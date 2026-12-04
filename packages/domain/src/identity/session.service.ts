import type { UnitOfWork } from '@pipeline/db';
import type { Actor } from '../shared/actor';
import { UnauthenticatedError } from '../shared/errors';

export function createSessionService({ uow }: { uow: UnitOfWork }) {
  return {
    /** Signs the actor out everywhere (FR-01 server-side revocation). Audited. */
    async revokeAllOwn(actor: Actor): Promise<{ revoked: number }> {
      if (actor.kind !== 'user') throw new UnauthenticatedError();
      return uow.run(async (r) => {
        const revoked = await r.sessions.deleteAllForUser(actor.userId);
        await r.audit.record({
          actorKind: 'USER',
          actorUserId: actor.userId,
          action: 'session.revoke_all',
          targetType: 'user',
          targetId: actor.userId,
          summary: { revoked },
        });
        return { revoked };
      });
    },
  };
}
export type SessionService = ReturnType<typeof createSessionService>;
