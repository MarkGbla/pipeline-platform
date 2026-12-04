import type { DbClient, PrismaClient } from './client';
import { createAuditRepository } from './repositories/audit.repository';
import { createOutboxRepository } from './repositories/outbox.repository';
import { createSdgRepository } from './repositories/sdg.repository';

export const createRepositories = (db: DbClient) => ({
  sdgs: createSdgRepository(db),
  outbox: createOutboxRepository(db),
  audit: createAuditRepository(db),
});
export type Repositories = ReturnType<typeof createRepositories>;

export const createUnitOfWork = (prisma: PrismaClient) => ({
  read: createRepositories(prisma),
  run: <T>(fn: (r: Repositories) => Promise<T>) => prisma.$transaction((tx) => fn(createRepositories(tx))),
});
export type UnitOfWork = ReturnType<typeof createUnitOfWork>;
