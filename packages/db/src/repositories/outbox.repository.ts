import type { DbClient } from '../client';
import type { Prisma } from '../generated/prisma/client';

export type NewOutboxEvent = {
  type: string;
  aggregateId: string;
  dedupeKey: string;
  payload?: Prisma.InputJsonValue;
  correlationId?: string;
};

export function createOutboxRepository(db: DbClient) {
  return {
    add: (e: NewOutboxEvent) => db.outboxEvent.create({ data: e, select: { id: true } }),
  };
}
export type OutboxRepository = ReturnType<typeof createOutboxRepository>;
