import { createPrismaClient, createUnitOfWork } from '@pipeline/db';
import { createSdgService } from '@pipeline/domain';

// The worker composition root. BullMQ, Mastra and the adapters are wired here in P0.6–P0.7.
export function createContainer(env: NodeJS.ProcessEnv = process.env) {
  if (!env.DATABASE_URL) throw new Error('DATABASE_URL is not set');
  const prisma = createPrismaClient(env.DATABASE_URL);
  const uow = createUnitOfWork(prisma);
  return { prisma, services: { sdgs: createSdgService({ uow }) } };
}
export type Container = ReturnType<typeof createContainer>;
