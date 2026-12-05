import type { Repositories, UnitOfWork } from '@pipeline/db';
import type { Clock } from '../ports/clock';
import type { EmailProvider } from '../ports/email';
import type { Tokens } from '../ports/security';
import { authorize } from '../authz/guard';
import type { OrgRole } from '../authz/resolve';
import type { Actor } from '../shared/actor';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  PreconditionFailedError,
  UnauthenticatedError,
  ValidationError,
} from '../shared/errors';
import { securityEvent } from '../notifications/notification.service';
import { auditActor, auditMeta, type RequestMeta } from '../shared/request-meta';
import { uniqueSlug } from '../shared/slug';

export const ORG_TYPES = ['NGO', 'GOVERNMENT', 'COMPANY', 'ACADEMIC', 'FUNDER', 'OTHER'] as const;
export type OrgType = (typeof ORG_TYPES)[number];
const INVITE_TTL_MS = 7 * 24 * 3600 * 1000;
/** Pseudo-role for a pending ownership transfer: accepting makes the invitee OWNER and the sender ADMIN. */
const TRANSFER = 'OWNER_TRANSFER';

type Deps = { uow: UnitOfWork; clock: Clock; tokens: Tokens; email: EmailProvider; appUrl: string };

const requireUser = (actor: Actor) => {
  if (actor.kind !== 'user') throw new UnauthenticatedError();
  return actor;
};

export function createOrganizationService({ uow, clock, tokens, email, appUrl }: Deps) {
  const load = async (r: Pick<Repositories, 'organizations'>, orgId: string) => {
    const org = await r.organizations.findById(orgId);
    if (!org) throw new NotFoundError('organization.not_found');
    return org;
  };
  const ctxOf = (org: { memberships: { userId: string; role: OrgRole }[] }) => ({
    org: { members: org.memberships },
  });
  const record = (
    r: Repositories,
    actor: Actor,
    action: string,
    orgId: string,
    meta?: RequestMeta,
    summary?: object,
  ) =>
    r.audit.record({
      ...auditActor(actor),
      ...auditMeta(meta),
      action,
      targetType: 'organization',
      targetId: orgId,
      summary,
    });
  /** Every org keeps at least one owner. Call after the change, inside the same locked transaction. */
  const assertHasOwner = async (r: Repositories, orgId: string) => {
    if ((await r.organizations.countOwners(orgId)) < 1)
      throw new PreconditionFailedError('organization.owner_required');
  };

  async function sendInvite(to: string, orgName: string, token: string, transfer: boolean) {
    const url = `${appUrl}/invitations/${token}`;
    const subject = transfer
      ? `Ownership of ${orgName} on Pipeline`
      : `You're invited to ${orgName} on Pipeline`;
    const text = transfer
      ? `You have been asked to take over ownership of ${orgName} on Pipeline.\n\nReview and accept: ${url}\n\nThe link expires in 7 days.`
      : `You have been invited to join ${orgName} on Pipeline.\n\nAccept: ${url}\n\nThe link expires in 7 days. If you were not expecting this, ignore it.`;
    try {
      await email.send({ to, subject, text });
      return true;
    } catch {
      return false; // the inviter can resend; the token is never stored in clear
    }
  }

  return {
    async create(
      actor: Actor,
      input: { name: string; type: OrgType; website?: string; description?: string },
      meta?: RequestMeta,
    ) {
      const { userId } = requireUser(actor);
      const name = input.name.trim();
      if (name.length < 2 || name.length > 120) throw new ValidationError('organization.name');
      return uow.run(async (r) => {
        const slug = await uniqueSlug(name, r.organizations.slugTaken);
        const org = await r.organizations.createWithOwner({ ...input, name, slug }, userId);
        await record(r, actor, 'organization.create', org.id, meta, { type: input.type });
        return org;
      });
    },

    /** Members see the full record; others see public fields only. */
    async get(actor: Actor, orgId: string) {
      const org = await load(uow.read, orgId);
      const member = actor.kind === 'user' && org.memberships.some((m) => m.userId === actor.userId);
      const { memberships: _m, ...pub } = org;
      return member ? org : { ...pub, memberships: undefined };
    },

    listMine: (actor: Actor) => uow.read.organizations.listForUser(requireUser(actor).userId),

    async update(
      actor: Actor,
      orgId: string,
      revision: number,
      patch: { name?: string; website?: string | null; description?: string | null },
      meta?: RequestMeta,
    ) {
      return uow.run(async (r) => {
        const org = await load(r, orgId);
        authorize(actor, 'org.update', ctxOf(org));
        if (!(await r.organizations.update(orgId, revision, patch)))
          throw new ConflictError('organization.revision_conflict');
        await record(r, actor, 'organization.update', orgId, meta, { fields: Object.keys(patch) });
      });
    },

    async invite(actor: Actor, orgId: string, inviteeEmail: string, role: OrgRole, meta?: RequestMeta) {
      const user = requireUser(actor);
      const to = inviteeEmail.trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s.]+(\.[^@\s.]+)+$/.test(to)) throw new ValidationError('invitation.email');
      const token = tokens.random();
      const { org, invitation } = await uow.run(async (r) => {
        const org = await load(r, orgId);
        authorize(actor, 'org.manageMembers', ctxOf(org));
        // Only owners can create owners.
        if (role === 'OWNER' && org.memberships.find((m) => m.userId === user.userId)?.role !== 'OWNER') {
          throw new ForbiddenError('organization.owner_only');
        }
        const invitation = await r.invitations.create({
          targetType: 'ORGANIZATION',
          targetId: orgId,
          email: to,
          role,
          tokenHash: tokens.hash(token),
          invitedById: user.userId,
          expiresAt: new Date(clock.now().getTime() + INVITE_TTL_MS),
        });
        await record(r, actor, 'organization.invite', orgId, meta, { role, invitationId: invitation.id });
        return { org, invitation };
      });
      return { ...invitation, emailSent: await sendInvite(to, org.name, token, false) };
    },

    async revokeInvitation(actor: Actor, orgId: string, invitationId: string, meta?: RequestMeta) {
      await uow.run(async (r) => {
        const org = await load(r, orgId);
        authorize(actor, 'org.manageMembers', ctxOf(org));
        if (!(await r.invitations.revoke(invitationId, 'ORGANIZATION', orgId, clock.now())))
          throw new NotFoundError('invitation.not_found');
        await record(r, actor, 'organization.invitation.revoke', orgId, meta, { invitationId });
      });
    },

    /** Members by name, for members of the organization. */
    async listMembers(actor: Actor, orgId: string) {
      const org = await load(uow.read, orgId);
      if (actor.kind !== 'user' || !org.memberships.some((m) => m.userId === actor.userId))
        throw new NotFoundError('organization.not_found');
      return (await uow.read.organizations.membersWithUsers(orgId)).map((m) => ({
        userId: m.userId,
        role: m.role,
        name: m.user.profile?.displayName ?? m.user.name ?? m.user.email,
        email: m.user.email,
      }));
    },

    async listInvitations(actor: Actor, orgId: string) {
      const org = await load(uow.read, orgId);
      authorize(actor, 'org.manageMembers', ctxOf(org));
      return uow.read.invitations.listOpen('ORGANIZATION', orgId, clock.now());
    },

    /** The signed-in user's verified email must match the invitation. */
    async acceptInvitation(actor: Actor, token: string, meta?: RequestMeta) {
      const { userId } = requireUser(actor);
      const now = clock.now();
      return uow.run(async (r) => {
        const inv = await r.invitations.findByTokenHash(tokens.hash(token));
        if (
          !inv ||
          inv.targetType !== 'ORGANIZATION' ||
          inv.revokedAt ||
          inv.acceptedAt ||
          inv.expiresAt <= now
        ) {
          throw new NotFoundError('invitation.not_found');
        }
        const me = await r.users.findMe(userId);
        if (!me?.email || me.email.toLowerCase() !== inv.email)
          throw new ForbiddenError('invitation.wrong_account');
        await r.organizations.lock(inv.targetId);
        const org = await load(r, inv.targetId);
        if (!(await r.invitations.accept(inv.id, userId, now)))
          throw new NotFoundError('invitation.not_found');
        const existing = org.memberships.find((m) => m.userId === userId);
        if (inv.role === TRANSFER) {
          if (!existing) throw new PreconditionFailedError('organization.transfer_requires_member');
          await r.organizations.setRole(org.id, userId, 'OWNER');
          if (org.memberships.some((m) => m.userId === inv.invitedById && m.role === 'OWNER')) {
            await r.organizations.setRole(org.id, inv.invitedById, 'ADMIN');
          }
          await record(r, actor, 'organization.ownership_transferred', org.id, meta, {
            from: inv.invitedById,
            to: userId,
          });
        } else if (existing) {
          throw new ConflictError('organization.already_member');
        } else {
          await r.organizations.addMember(org.id, userId, inv.role as OrgRole);
          await record(r, actor, 'organization.member.join', org.id, meta, { role: inv.role });
        }
        return { orgId: org.id };
      });
    },

    async changeRole(actor: Actor, orgId: string, userId: string, role: OrgRole, meta?: RequestMeta) {
      const me = requireUser(actor);
      await uow.run(async (r) => {
        await r.organizations.lock(orgId);
        const org = await load(r, orgId);
        authorize(actor, 'org.manageMembers', ctxOf(org));
        const target = org.memberships.find((m) => m.userId === userId);
        if (!target) throw new NotFoundError('membership.not_found');
        const myRole = org.memberships.find((m) => m.userId === me.userId)?.role;
        if ((role === 'OWNER' || target.role === 'OWNER') && myRole !== 'OWNER')
          throw new ForbiddenError('organization.owner_only');
        await r.organizations.setRole(orgId, userId, role);
        await assertHasOwner(r, orgId);
        await securityEvent(r, userId, 'role_changed', clock.now(), { scope: org.name });
        await record(r, actor, 'organization.member.role_change', orgId, meta, {
          userId,
          from: target.role,
          to: role,
        });
      });
    },

    async removeMember(actor: Actor, orgId: string, userId: string, meta?: RequestMeta) {
      const me = requireUser(actor);
      await uow.run(async (r) => {
        await r.organizations.lock(orgId);
        const org = await load(r, orgId);
        const self = userId === me.userId; // leaving needs no manage permission
        if (!self) authorize(actor, 'org.manageMembers', ctxOf(org));
        const target = org.memberships.find((m) => m.userId === userId);
        if (!target) throw new NotFoundError('membership.not_found');
        if (
          !self &&
          target.role === 'OWNER' &&
          org.memberships.find((m) => m.userId === me.userId)?.role !== 'OWNER'
        ) {
          throw new ForbiddenError('organization.owner_only');
        }
        await r.organizations.removeMember(orgId, userId);
        await assertHasOwner(r, orgId);
        await record(
          r,
          actor,
          self ? 'organization.member.leave' : 'organization.member.remove',
          orgId,
          meta,
          { userId, role: target.role },
        );
      });
    },

    /** Step 1 of 2: an owner proposes a new owner (an existing member), who must accept. */
    async startOwnershipTransfer(actor: Actor, orgId: string, toUserId: string, meta?: RequestMeta) {
      const me = requireUser(actor);
      const token = tokens.random();
      const { org, to } = await uow.run(async (r) => {
        const org = await load(r, orgId);
        if (org.memberships.find((m) => m.userId === me.userId)?.role !== 'OWNER')
          throw new ForbiddenError('organization.owner_only');
        if (!org.memberships.some((m) => m.userId === toUserId))
          throw new PreconditionFailedError('organization.transfer_requires_member');
        const target = await r.users.findMe(toUserId);
        if (!target?.email) throw new PreconditionFailedError('user.email_required');
        await r.invitations.create({
          targetType: 'ORGANIZATION',
          targetId: orgId,
          email: target.email.toLowerCase(),
          role: TRANSFER,
          tokenHash: tokens.hash(token),
          invitedById: me.userId,
          expiresAt: new Date(clock.now().getTime() + INVITE_TTL_MS),
        });
        await record(r, actor, 'organization.ownership_transfer.start', orgId, meta, { to: toUserId });
        return { org, to: target.email };
      });
      return { emailSent: await sendInvite(to, org.name, token, true) };
    },
  };
}
export type OrganizationService = ReturnType<typeof createOrganizationService>;
