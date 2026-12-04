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
  ipHash?: string;
  userAgent?: string;
  correlationId?: string;
};

export type AuditFilter = {
  actorUserId?: string;
  targetType?: string;
  targetId?: string;
  action?: string;
  before?: Date;
  limit: number;
};

export function createAuditRepository(db: DbClient) {
  // Append-only by design: no update/delete methods.
  return {
    record: (e: NewAuditEvent) => db.auditEvent.create({ data: e, select: { id: true } }),
    /** Keyset pagination on createdAt for the admin viewer. */
    list: (f: AuditFilter) =>
      db.auditEvent.findMany({
        where: {
          actorUserId: f.actorUserId,
          targetType: f.targetType,
          targetId: f.targetId,
          action: f.action ? { startsWith: f.action } : undefined,
          createdAt: f.before ? { lt: f.before } : undefined,
        },
        orderBy: { createdAt: 'desc' },
        take: f.limit,
      }),
  };
}
export type AuditRepository = ReturnType<typeof createAuditRepository>;
