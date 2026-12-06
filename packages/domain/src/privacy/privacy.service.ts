import type { AvatarService } from '../identity/avatar.service';
import type { Repositories, UnitOfWork } from '@pipeline/db';
import { authorize } from '../authz/guard';
import type { Clock } from '../ports/clock';
import type { Actor } from '../shared/actor';
import {
  ConflictError,
  NotFoundError,
  PreconditionFailedError,
  UnauthenticatedError,
  ValidationError,
} from '../shared/errors';
import { auditActor, auditMeta, type RequestMeta } from '../shared/request-meta';

export const DSAR_SLA_DAYS = 30;
export const DATA_REQUEST_TYPES = ['EXPORT', 'CORRECTION', 'DELETION', 'OBJECTION'] as const;
export type DataRequestType = (typeof DATA_REQUEST_TYPES)[number];
const json = (v: unknown) =>
  JSON.parse(JSON.stringify(v, (_k, x) => (typeof x === 'bigint' ? x.toString() : x))) as unknown;

/**
 * Data-subject requests (P4.3). Requests come from a signed-in session of the account itself (identity check), get a
 * one-month due date and are handled by a stepped-up admin. Completing a deletion anonymizes the person.
 */
export function createPrivacyService({
  uow,
  clock,
  avatars,
}: {
  uow: UnitOfWork;
  clock: Clock;
  /** Removes the profile photo file once a deletion completes. */
  avatars?: Pick<AvatarService, 'purgeLater'>;
}) {
  const userId = (actor: Actor) => {
    if (actor.kind !== 'user') throw new UnauthenticatedError();
    return actor.userId;
  };
  const audit = (
    r: Repositories,
    actor: Actor,
    action: string,
    targetId: string,
    meta?: RequestMeta,
    summary?: object,
    reason?: string,
  ) =>
    r.audit.record({
      ...auditActor(actor),
      ...auditMeta(meta),
      action,
      targetType: 'user',
      targetId,
      summary,
      reason,
    });

  return {
    async request(actor: Actor, type: DataRequestType, note: string | undefined, meta?: RequestMeta) {
      const uid = userId(actor);
      if ((type === 'CORRECTION' || type === 'OBJECTION') && !note?.trim())
        throw new ValidationError('data_request.note_required');
      return uow.run(async (r) => {
        if (await r.privacy.openRequest(uid, type)) throw new ConflictError('data_request.already_open');
        const now = clock.now();
        const req = await r.privacy.createRequest({
          userId: uid,
          type,
          note: note?.trim().slice(0, 2000),
          dueAt: new Date(now.getTime() + DSAR_SLA_DAYS * 864e5),
        });
        if (type === 'DELETION') await r.users.setStatus(uid, 'PENDING_DELETION');
        await audit(r, actor, `user.${type.toLowerCase()}_requested`, uid, meta, { requestId: req.id });
        return req;
      });
    },

    myRequests: (actor: Actor) => uow.read.privacy.myRequests(userId(actor)),

    /** Self-service access/portability: the full personal-data bundle as JSON, right away. */
    async exportMine(actor: Actor, meta?: RequestMeta) {
      const uid = userId(actor);
      const data = await uow.read.privacy.exportUser(uid);
      await uow.run((r) => audit(r, actor, 'user.data_exported', uid, meta));
      return {
        exportedAt: clock.now().toISOString(),
        format: 'pipeline-personal-data/1',
        ...(json(data) as object),
      };
    },

    /** Admin queue, oldest due first, with overdue flags. */
    async queue(actor: Actor) {
      authorize(actor, 'privacy.handle', { now: clock.now() });
      const now = clock.now();
      return (await uow.read.privacy.queue()).map((q) => ({ ...q, overdue: !!q.dueAt && q.dueAt < now }));
    },

    /** Admin handles one request. Completing a DELETION anonymizes the person in the same transaction. */
    async handle(
      actor: Actor,
      id: string,
      input: { status: 'IN_PROGRESS' | 'COMPLETED' | 'REJECTED'; resolution?: string },
      meta?: RequestMeta,
    ) {
      authorize(actor, 'privacy.handle', { now: clock.now() });
      const admin = userId(actor);
      const resolution = input.resolution?.trim();
      if (input.status !== 'IN_PROGRESS' && (!resolution || resolution.length < 10))
        throw new ValidationError('data_request.resolution_required');
      // Read before the transaction anonymizes the profile, so the photo file can be removed after it commits.
      const pending = await uow.read.privacy.findRequest(id);
      const purge =
        pending?.type === 'DELETION' && input.status === 'COMPLETED' && avatars
          ? await avatars.purgeLater(pending.userId)
          : null;
      const done = await uow.run(async (r) => {
        const req = await r.privacy.findRequest(id);
        if (!req) throw new NotFoundError('data_request.not_found');
        if (req.type === 'DELETION' && input.status === 'COMPLETED') {
          const blocking = await r.privacy.soleOwnerships(req.userId);
          if (blocking.length)
            throw new PreconditionFailedError(
              'data_request.sole_owner',
              `Hand over first: ${blocking.join(', ')}`,
            );
          await r.privacy.anonymizeUser(req.userId);
        }
        if (req.type === 'DELETION' && input.status === 'REJECTED')
          await r.users.setStatus(req.userId, 'ACTIVE');
        const done = input.status !== 'IN_PROGRESS';
        if (
          !(await r.privacy.setRequest(id, ['OPEN', 'IN_PROGRESS'], {
            status: input.status,
            handledById: admin,
            resolution,
            completedAt: done ? clock.now() : undefined,
          }))
        )
          throw new ConflictError('data_request.closed');
        await audit(
          r,
          actor,
          `data_request.${input.status.toLowerCase()}`,
          req.userId,
          meta,
          { requestId: id, type: req.type },
          resolution,
        );
        return { status: input.status };
      });
      await purge?.();
      return done;
    },
  };
}
export type PrivacyService = ReturnType<typeof createPrivacyService>;

export const RETENTION = {
  webhookPayloadDays: 30,
  rateLimitBucketDays: 2,
} as const;

/** Daily retention purge (P4.3). Assistant messages expire through their own `expiresAt` (90 days). */
export function createRetentionService({ uow, clock }: { uow: UnitOfWork; clock: Clock }) {
  return {
    async purge() {
      const now = clock.now();
      const days = (n: number) => new Date(now.getTime() - n * 864e5);
      return uow.run(async (r) => ({
        sessions: await r.privacy.purgeExpiredSessions(now),
        verificationTokens: await r.privacy.purgeExpiredTokens(now),
        webhookPayloads: await r.privacy.purgeWebhookPayloads(days(RETENTION.webhookPayloadDays)),
        rateLimitBuckets: await r.privacy.purgeRateLimitBuckets(days(RETENTION.rateLimitBucketDays)),
      }));
    },
  };
}
