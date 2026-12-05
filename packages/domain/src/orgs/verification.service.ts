import type { Repositories, UnitOfWork } from '@pipeline/db';
import { authorize } from '../authz/guard';
import type { Clock } from '../ports/clock';
import type { EmailProvider } from '../ports/email';
import type { Tokens } from '../ports/security';
import type { Actor } from '../shared/actor';
import {
  ConflictError,
  NotFoundError,
  PreconditionFailedError,
  UnauthenticatedError,
  ValidationError,
} from '../shared/errors';
import { auditActor, auditMeta, type RequestMeta } from '../shared/request-meta';

export const ORG_VERIFICATION_DECIDED = 'org.verification_decided';
const EMAIL_TTL_MS = 3 * 86400_000;

export type VerificationInput = {
  legalName: string;
  registrationCountry: string;
  registrationNumber?: string;
  website: string;
  officialEmail: string;
  documents: string[];
  contactName: string;
};

/** The email must be at the website's own domain or a subdomain of it (www. is ignored): a shared parent like gov.sl is not enough. */
export function emailMatchesWebsite(email: string, website: string): boolean {
  let host: string;
  try {
    host = new URL(website).hostname.toLowerCase();
  } catch {
    return false;
  }
  const domain = email.toLowerCase().split('@')[1] ?? '';
  const site = host.startsWith('www.') ? host.slice(4) : host;
  return !!domain && (domain === site || domain.endsWith(`.${site}`));
}

/**
 * Institution verification (P3.1): org admins request it with legal details, a confirmed email at the
 * organization's own domain and document links; platform admins (step-up) verify, reject or ask for more.
 * shortcut: documents are links (as in P2.5 submissions), not private S3 uploads; add uploads with the upload UI.
 */
export function createOrgVerificationService({
  uow,
  clock,
  tokens,
  email,
  appUrl,
}: {
  uow: UnitOfWork;
  clock: Clock;
  tokens: Tokens;
  email: EmailProvider;
  appUrl: string;
}) {
  const userId = (actor: Actor) => {
    if (actor.kind !== 'user') throw new UnauthenticatedError();
    return actor.userId;
  };
  const audit = (
    r: Repositories,
    actor: Actor,
    action: string,
    orgId: string,
    meta?: RequestMeta,
    reason?: string,
  ) =>
    r.audit.record({
      ...auditActor(actor),
      ...auditMeta(meta),
      action,
      targetType: 'organization',
      targetId: orgId,
      reason,
    });
  const orgAdmin = async (r: Pick<Repositories, 'organizations'>, actor: Actor, orgId: string) => {
    const org = await r.organizations.findById(orgId);
    if (!org) throw new NotFoundError('organization.not_found');
    authorize(actor, 'org.update', { org: { members: org.memberships } });
    return org;
  };
  const decided = (r: Repositories, orgId: string, verificationId: string, state: string, reason?: string) =>
    r.outbox.add({
      type: ORG_VERIFICATION_DECIDED,
      aggregateId: orgId,
      dedupeKey: `${ORG_VERIFICATION_DECIDED}:${verificationId}:${state}`,
      payload: { verificationId, state, reason },
    });

  return {
    async request(actor: Actor, orgId: string, input: VerificationInput, meta?: RequestMeta) {
      const by = userId(actor);
      if (!emailMatchesWebsite(input.officialEmail, input.website))
        throw new ValidationError('verification.email_domain');
      const token = tokens.random();
      const now = clock.now();
      const { id, orgName } = await uow.run(async (r) => {
        await r.organizations.lock(orgId);
        const org = await orgAdmin(r, actor, orgId);
        const v = await r.orgVerifications.create({
          orgId,
          ...input,
          officialEmail: input.officialEmail.toLowerCase(),
          registrationCountry: input.registrationCountry.toUpperCase(),
          emailTokenHash: tokens.hash(token),
          emailTokenExpiresAt: new Date(now.getTime() + EMAIL_TTL_MS),
          requestedById: by,
        });
        // A verified org stays verified while re-verification is reviewed.
        if (org.verificationStatus !== 'VERIFIED') await r.orgVerifications.setOrgStatus(orgId, 'PENDING');
        await audit(r, actor, 'organization.verification.request', orgId, meta);
        return { id: v.id, orgName: org.name };
      });
      const sent = await email
        .send({
          to: input.officialEmail,
          subject: `Confirm ${orgName}'s address on Pipeline`,
          text: `Someone asked to verify ${orgName} on Pipeline using this address.\n\nConfirm it: ${appUrl}/org-verification/confirm?token=${encodeURIComponent(token)}\n\nThe link expires in 3 days. If you don't know about this, ignore it.`,
        })
        .then(() => true)
        .catch(() => false);
      return { id, emailSent: sent };
    },

    /** The emailed link: proves control of an address at the organization's domain. */
    async confirmEmail(token: string) {
      const v = await uow.read.orgVerifications.byTokenHash(tokens.hash(token));
      if (!v || !v.emailTokenExpiresAt || v.emailTokenExpiresAt < clock.now())
        throw new ValidationError('verification.bad_token');
      await uow.run((r) => r.orgVerifications.confirmEmail(v.id, clock.now()));
      return { orgId: v.orgId };
    },

    async status(actor: Actor, orgId: string) {
      await orgAdmin(uow.read, actor, orgId);
      return (await uow.read.orgVerifications.history(orgId)).map(({ emailTokenHash: _h, ...v }) => v);
    },

    async queue(actor: Actor) {
      authorize(actor, 'org.verify', { now: clock.now() });
      return (await uow.read.orgVerifications.queue()).map(({ emailTokenHash: _h, ...v }) => v);
    },

    async decide(
      actor: Actor,
      id: string,
      input: { decision: 'VERIFIED' | 'REJECTED' | 'INFO_REQUESTED'; reason: string },
      meta?: RequestMeta,
    ) {
      const by = userId(actor);
      authorize(actor, 'org.verify', { now: clock.now() });
      const reason = input.reason.trim();
      if (reason.length < 10) throw new ValidationError('verification.reason_required');
      return uow.run(async (r) => {
        const v = await r.orgVerifications.find(id);
        if (!v) throw new NotFoundError('verification.not_found');
        if (input.decision === 'VERIFIED' && !v.emailVerifiedAt)
          throw new PreconditionFailedError('verification.email_unconfirmed');
        if (
          !(await r.orgVerifications.decide(id, 'PENDING', {
            state: input.decision,
            decidedById: by,
            decisionReason: reason,
            decidedAt: clock.now(),
          }))
        )
          throw new ConflictError('verification.already_decided');
        const wasVerified = v.org.verificationStatus === 'VERIFIED';
        if (input.decision === 'VERIFIED') await r.orgVerifications.setOrgStatus(v.orgId, 'VERIFIED');
        else if (input.decision === 'REJECTED' && !wasVerified)
          await r.orgVerifications.setOrgStatus(v.orgId, 'REJECTED');
        await decided(r, v.orgId, id, input.decision, reason);
        await audit(
          r,
          actor,
          `organization.verification.${input.decision.toLowerCase()}`,
          v.orgId,
          meta,
          reason,
        );
        return { state: input.decision };
      });
    },

    /** Withdraw a verification (e.g. the organization closed or misrepresented itself). Re-verify by requesting again. */
    async revoke(actor: Actor, orgId: string, reason: string, meta?: RequestMeta) {
      const by = userId(actor);
      authorize(actor, 'org.verify', { now: clock.now() });
      if (reason.trim().length < 10) throw new ValidationError('verification.reason_required');
      return uow.run(async (r) => {
        await r.organizations.lock(orgId);
        const v = await r.orgVerifications.latestVerified(orgId);
        if (!v) throw new PreconditionFailedError('verification.not_verified');
        await r.orgVerifications.decide(v.id, 'VERIFIED', {
          state: 'REVOKED',
          decidedById: by,
          decisionReason: reason.trim(),
          decidedAt: clock.now(),
        });
        await r.orgVerifications.setOrgStatus(orgId, 'UNVERIFIED');
        await decided(r, orgId, v.id, 'REVOKED', reason.trim());
        await audit(r, actor, 'organization.verification.revoke', orgId, meta, reason.trim());
        return { state: 'REVOKED' as const };
      });
    },
  };
}
export type OrgVerificationService = ReturnType<typeof createOrgVerificationService>;
