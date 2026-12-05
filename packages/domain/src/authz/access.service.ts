import type { UnitOfWork } from '@pipeline/db';
import type { Clock } from '../ports/clock';
import type { Actor } from '../shared/actor';
import { ForbiddenError, ValidationError } from '../shared/errors';
import { auditActor, auditMeta, type RequestMeta } from '../shared/request-meta';

const MAX_MINUTES = 60;
export type GrantTarget = 'project' | 'organization';

/** Scoped admin access to private records: stated reason, time-boxed, audited (P1.2). */
export function createAccessService({ uow, clock }: { uow: UnitOfWork; clock: Clock }) {
  return {
    async grant(
      actor: Actor,
      target: { type: GrantTarget; id: string },
      reason: string,
      minutes: number,
      meta?: RequestMeta,
    ) {
      const now = clock.now();
      const elevated =
        actor.kind === 'user' &&
        actor.platformRoles.includes('ADMIN') &&
        !!actor.elevatedUntil &&
        actor.elevatedUntil > now;
      if (actor.kind !== 'user' || !actor.platformRoles.includes('ADMIN'))
        throw new ForbiddenError('access_grant.forbidden');
      if (!elevated) throw new ForbiddenError('auth.step_up_required');
      const why = reason.trim();
      if (why.length < 10) throw new ValidationError('access_grant.reason_required');
      if (!Number.isInteger(minutes) || minutes < 1 || minutes > MAX_MINUTES)
        throw new ValidationError('access_grant.duration');
      return uow.run(async (r) => {
        const g = await r.accessGrants.create({
          adminUserId: actor.userId,
          targetType: target.type,
          targetId: target.id,
          reason: why,
          expiresAt: new Date(now.getTime() + minutes * 60_000),
        });
        await r.audit.record({
          ...auditActor(actor),
          ...auditMeta(meta),
          action: 'admin.access_grant',
          targetType: target.type,
          targetId: target.id,
          reason: why,
          summary: { minutes },
        });
        return g;
      });
    },

    /** Loader for AuthzContext.accessGrant. */
    async liveGrant(actor: Actor, target: { type: GrantTarget; id: string }) {
      if (actor.kind !== 'user' || !actor.platformRoles.includes('ADMIN')) return undefined;
      return (
        (await uow.read.accessGrants.findLive(actor.userId, target.type, target.id, clock.now())) ?? undefined
      );
    },
  };
}
export type AccessService = ReturnType<typeof createAccessService>;
