import 'server-only';
import { createAuthAdapter, createPrismaClient, createUnitOfWork } from '@pipeline/db';
import {
  createJobService,
  createSdgService,
  createSessionService,
  createSummaryService,
} from '@pipeline/domain';
// Subpath imports keep worker-only code (BullMQ, Mastra, AI SDK) out of the web bundle.
import { loadIntegrationsConfig } from '@pipeline/integrations/config';
import { createEmailProvider } from '@pipeline/integrations/email';

// The web composition root: the only place that builds the Prisma client, unit of work, adapters and services.
function build() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set');
  const integrations = loadIntegrationsConfig(process.env);
  const prisma = createPrismaClient(url);
  const uow = createUnitOfWork(prisma);
  return {
    prisma,
    uow,
    authAdapter: createAuthAdapter(prisma),
    email: createEmailProvider(integrations.email),
    services: {
      sdgs: createSdgService({ uow }),
      jobs: createJobService({ uow }),
      sessions: createSessionService({ uow }),
      summaries: createSummaryService({ uow }),
    },
  };
}
export type Container = ReturnType<typeof build>;

// One instance per server process (survives dev hot reloads).
const g = globalThis as { __pipelineContainer?: Container };
export const getContainer = (): Container => (g.__pipelineContainer ??= build());
