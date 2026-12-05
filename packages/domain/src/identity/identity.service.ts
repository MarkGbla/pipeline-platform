import type { ProfilePatch, UnitOfWork } from '@pipeline/db';
import type { Clock } from '../ports/clock';
import type { SecretBox, Totp } from '../ports/security';
import { ANONYMOUS, type Actor } from '../shared/actor';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  PreconditionFailedError,
  UnauthenticatedError,
  ValidationError,
} from '../shared/errors';
import { enforceLimit } from '../shared/rate-limit';
import { securityEvent } from '../notifications/notification.service';
import { auditActor, auditMeta, type RequestMeta } from '../shared/request-meta';

export const SESSION_MAX_AGE_MS = 7 * 24 * 3600 * 1000;
export const STEP_UP_MS = 10 * 60 * 1000;

type Deps = { uow: UnitOfWork; clock: Clock; totp: Totp; secretBox: SecretBox };

const requireUser = (actor: Actor) => {
  if (actor.kind !== 'user') throw new UnauthenticatedError();
  return actor;
};

export function createIdentityService({ uow, clock, totp, secretBox }: Deps) {
  const audit = (actor: Actor, action: string, targetId: string, meta?: RequestMeta, summary?: object) =>
    uow.read.audit.record({
      ...auditActor(actor),
      ...auditMeta(meta),
      action,
      targetType: 'user',
      targetId,
      summary,
    });

  return {
    /** Session cookie → Actor. Expired sessions and suspended users resolve to anonymous. */
    async actorForSessionToken(token: string | undefined): Promise<Actor> {
      if (!token) return ANONYMOUS;
      const now = clock.now();
      const s = await uow.read.sessions.findActive(token, now);
      if (!s || s.user.status === 'SUSPENDED') return ANONYMOUS;
      await uow.read.sessions.touch(s.id, s.expires, now, SESSION_MAX_AGE_MS);
      return {
        kind: 'user',
        userId: s.user.id,
        platformRoles: s.user.platformRoles,
        sessionId: s.id,
        elevatedUntil: s.elevatedUntil ?? undefined,
      };
    },

    async getMe(actor: Actor) {
      const { userId } = requireUser(actor);
      const me = await uow.read.users.findMe(userId);
      if (!me) throw new NotFoundError('user.not_found');
      const { totp: t, ...rest } = me;
      return { ...rest, totpEnrolled: !!t?.confirmedAt, accounts: await uow.read.users.listAccounts(userId) };
    },

    async updateProfile(actor: Actor, patch: ProfilePatch, meta?: RequestMeta) {
      const { userId } = requireUser(actor);
      return uow.run(async (r) => {
        const profile = await r.users.upsertProfile(userId, patch);
        await r.audit.record({
          ...auditActor(actor),
          ...auditMeta(meta),
          action: 'user.profile.update',
          targetType: 'user',
          targetId: userId,
          summary: { fields: Object.keys(patch) },
        });
        return profile;
      });
    },

    async listSessions(actor: Actor) {
      const { userId, sessionId } = requireUser(actor);
      const rows = await uow.read.sessions.listForUser(userId);
      return rows.map(({ elevatedUntil: _e, ...r }) => ({ ...r, current: r.id === sessionId }));
    },

    /** Magic-link requests per address (anti-abuse: stops mail bombing someone's inbox). */
    async allowSignInEmail(email: string, ip?: string) {
      await uow.run(async (r) => {
        if (ip) await enforceLimit(r, 'signInIp', ip, clock.now());
        await enforceLimit(r, 'signInEmail', email.trim().toLowerCase(), clock.now());
      });
    },

    /** Auth.js sign-in event: tell the user (security notice). */
    async recordSignIn(userId: string) {
      await uow.run((r) => securityEvent(r, userId, 'sign_in', clock.now()));
    },

    async revokeSession(actor: Actor, id: string, meta?: RequestMeta) {
      const { userId } = requireUser(actor);
      const n = await uow.read.sessions.deleteForUser(userId, id);
      if (!n) throw new NotFoundError('session.not_found');
      await audit(actor, 'session.revoke', userId, meta, { sessionId: id });
      await uow.run((r) => securityEvent(r, userId, 'session_revoked', clock.now()));
    },

    /** Signs the actor out everywhere (FR-01 server-side revocation). */
    async revokeAllOwn(actor: Actor, meta?: RequestMeta): Promise<{ revoked: number }> {
      const { userId } = requireUser(actor);
      return uow.run(async (r) => {
        const revoked = await r.sessions.deleteAllForUser(userId);
        await securityEvent(r, userId, 'session_revoked', clock.now());
        await r.audit.record({
          ...auditActor(actor),
          ...auditMeta(meta),
          action: 'session.revoke_all',
          targetType: 'user',
          targetId: userId,
          summary: { revoked },
        });
        return { revoked };
      });
    },

    /** Creates a DataRequest; the deletion workflow itself is P4.3. */
    async requestDeletion(actor: Actor, note: string | undefined, meta?: RequestMeta) {
      const { userId } = requireUser(actor);
      return uow.run(async (r) => {
        if (await r.users.findOpenDataRequest(userId, 'DELETION'))
          throw new ConflictError('data_request.already_open');
        const req = await r.users.createDataRequest(userId, 'DELETION', note?.slice(0, 2000));
        await r.audit.record({
          ...auditActor(actor),
          ...auditMeta(meta),
          action: 'user.deletion_requested',
          targetType: 'user',
          targetId: userId,
        });
        return req;
      });
    },

    // ---- Admin TOTP step-up (P1.1) ----

    async beginTotpEnrollment(actor: Actor, accountLabel: string) {
      const { userId } = requireUser(actor);
      const existing = await uow.read.users.findTotp(userId);
      if (existing?.confirmedAt) throw new ConflictError('totp.already_enrolled');
      const secret = totp.newSecret();
      await uow.read.users.upsertPendingTotp(userId, secretBox.seal(secret));
      return { secret, otpauthUri: totp.uri(secret, accountLabel) };
    },

    async confirmTotpEnrollment(actor: Actor, code: string, meta?: RequestMeta) {
      const { userId } = requireUser(actor);
      const cred = await uow.read.users.findTotp(userId);
      if (!cred || cred.confirmedAt) throw new PreconditionFailedError('totp.no_pending_enrollment');
      const step = totp.verify(secretBox.open(cred.secretEncrypted), code, clock.now());
      if (step === null) throw new ValidationError('totp.invalid_code');
      await uow.read.users.confirmTotp(userId, clock.now(), step);
      await audit(actor, 'user.totp.enrolled', userId, meta);
    },

    /** Marks the current session elevated for 10 minutes. Each code works once. */
    async stepUp(actor: Actor, code: string, meta?: RequestMeta): Promise<{ elevatedUntil: Date }> {
      const user = requireUser(actor);
      if (!user.platformRoles.includes('ADMIN')) throw new ForbiddenError('auth.step_up.not_admin');
      if (!user.sessionId) throw new PreconditionFailedError('auth.session_required');
      const cred = await uow.read.users.findTotp(user.userId);
      if (!cred?.confirmedAt) throw new PreconditionFailedError('totp.not_enrolled');
      const step = totp.verify(secretBox.open(cred.secretEncrypted), code, clock.now());
      if (step === null || !(await uow.read.users.useTotpStep(user.userId, step))) {
        await audit(actor, 'auth.step_up.failed', user.userId, meta);
        throw new ValidationError('totp.invalid_code');
      }
      const elevatedUntil = new Date(clock.now().getTime() + STEP_UP_MS);
      await uow.read.sessions.setElevatedUntil(user.sessionId, elevatedUntil);
      await audit(actor, 'auth.step_up', user.userId, meta);
      return { elevatedUntil };
    },
  };
}
export type IdentityService = ReturnType<typeof createIdentityService>;
