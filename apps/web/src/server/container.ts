import 'server-only';
import { createPrismaClient, createUnitOfWork } from '@pipeline/db';
import { createSdgService } from '@pipeline/domain';

// The web composition root: the only place that builds the Prisma client, unit of work, adapters and services.
function build() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set');
  const prisma = createPrismaClient(url);
  const uow = createUnitOfWork(prisma);
  return { prisma, services: { sdgs: createSdgService({ uow }) } };
}
export type Container = ReturnType<typeof build>;

// One instance per server process (survives dev hot reloads).
const g = globalThis as { __pipelineContainer?: Container };
export const getContainer = (): Container => (g.__pipelineContainer ??= build());
