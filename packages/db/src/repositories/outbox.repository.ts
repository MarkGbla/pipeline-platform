import type { DbClient } from '../client';
import type { Prisma } from '../generated/prisma/client';

export type NewOutboxEvent = {
  type: string;
  aggregateId: string;
  dedupeKey: string;
  payload?: Prisma.InputJsonValue;
  correlationId?: string;
  availableAt?: Date;
};

export type ClaimedOutboxEvent = {
  id: string;
  type: string;
  aggregateId: string;
  dedupeKey: string;
  payload: Prisma.JsonValue;
  correlationId: string | null;
};

export function createOutboxRepository(db: DbClient) {
  return {
    add: (e: NewOutboxEvent) => db.outboxEvent.create({ data: e, select: { id: true } }),
    /** Adds the event unless one with the same dedupeKey exists (ON CONFLICT DO NOTHING); true when added. */
    addOnce: async (e: NewOutboxEvent) =>
      (await db.outboxEvent.createMany({ data: [e], skipDuplicates: true })).count === 1,
    /**
     * Locks up to `limit` unpublished rows. Call inside a transaction: concurrent relays skip locked rows,
     * so each event is claimed by one relay at a time.
     */
    claimUnpublished: (limit: number, now: Date) =>
      db.$queryRaw<ClaimedOutboxEvent[]>`
        SELECT id, type, "aggregateId", "dedupeKey", payload, "correlationId"
        FROM "OutboxEvent"
        WHERE "publishedAt" IS NULL AND "availableAt" <= ${now}
        ORDER BY "createdAt"
        LIMIT ${limit}
        FOR UPDATE SKIP LOCKED`,
    markPublished: (ids: string[], at: Date) =>
      db.outboxEvent.updateMany({ where: { id: { in: ids }, publishedAt: null }, data: { publishedAt: at } }),
    recordFailure: (id: string, error: string) =>
      db.outboxEvent.update({
        where: { id },
        data: { attempts: { increment: 1 }, lastError: error.slice(0, 2000) },
      }),
  };
}
export type OutboxRepository = ReturnType<typeof createOutboxRepository>;
