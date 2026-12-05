import type { UnitOfWork } from '@pipeline/db';
import type { Actor } from '../shared/actor';
import { authorize } from '../authz/guard';

/** Admin audit viewer (P1.12). Recording happens inside each service's unit of work. */
export function createAuditService({ uow }: { uow: Pick<UnitOfWork, 'read'> }) {
  return {
    list(
      actor: Actor,
      f: {
        actorUserId?: string;
        targetType?: string;
        targetId?: string;
        action?: string;
        before?: Date;
        limit?: number;
      },
    ) {
      authorize(actor, 'admin.audit.view');
      return uow.read.audit.list({ ...f, limit: Math.min(Math.max(f.limit ?? 50, 1), 200) });
    },
  };
}
export type AuditService = ReturnType<typeof createAuditService>;
