import type { DbClient } from '../client';
import type { ActorKind, Prisma } from '../generated/prisma/client';

export type NewAuditEvent = {
  actorKind: ActorKind;
  actorUserId?: string;
  agentName?: string;
  action: string;
  targetType: string;
  targetId: string;
  reason?: string;
  summary?: Prisma.InputJsonValue;
  correlationId?: string;
};

export function createAuditRepository(db: DbClient) {
  // Append-only by design: no update/delete methods.
  return {
    record: (e: NewAuditEvent) => db.auditEvent.create({ data: e, select: { id: true } }),
  };
}
export type AuditRepository = ReturnType<typeof createAuditRepository>;
