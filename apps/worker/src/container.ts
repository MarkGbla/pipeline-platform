import { createAgentRuntime } from '@pipeline/agents';
import { createPrismaClient, createUnitOfWork } from '@pipeline/db';
import {
  createAdmissionService,
  createGitHubService,
  createJobService,
  createNotificationService,
  createOutboxRelayService,
  createSdgService,
  createSummaryService,
  systemClock,
} from '@pipeline/domain';
import {
  createBullJobQueue,
  createEmailProvider,
  createGitHubAppClient,
  createModels,
  createRedisConnection,
} from '@pipeline/integrations';
import type { WorkerConfig } from './config';

// The worker composition root: builds the Prisma client, adapters, agent runtime and services.
export function createContainer(cfg: WorkerConfig) {
  const prisma = createPrismaClient(cfg.databaseUrl);
  const uow = createUnitOfWork(prisma);
  const redis = createRedisConnection(cfg.redisUrl, 'pipeline-worker');
  const queue = createBullJobQueue(redis);
  const models = createModels(cfg.integrations.ai);
  const agents = createAgentRuntime({ models, storage: { connectionString: cfg.databaseUrl } });
  const email = createEmailProvider(cfg.integrations.email);

  const services = {
    sdgs: createSdgService({ uow }),
    jobs: createJobService({ uow }),
    outboxRelay: createOutboxRelayService({ uow, queue, clock: systemClock }),
    summaries: createSummaryService({ uow, workflow: agents.summaryWorkflow }),
    // shortcut: no screener until the Compliance Agent lands (P1.7); screening reports "unavailable" meanwhile.
    admission: createAdmissionService({ uow, clock: systemClock }),
    notifications: createNotificationService({ uow, email, appUrl: cfg.appUrl }),
    // The worker never signs or verifies browser tokens; it only processes deliveries and syncs.
    github: createGitHubService({
      uow,
      clock: systemClock,
      github: cfg.integrations.github ? createGitHubAppClient(cfg.integrations.github) : null,
      signer: {
        sign: () => {
          throw new Error('not used in the worker');
        },
        verify: () => null,
      },
    }),
  };

  return {
    prisma,
    redis,
    queue,
    email,
    services,
    async close() {
      await queue.close();
      await agents.close();
      await prisma.$disconnect();
      redis.disconnect();
    },
  };
}
export type Container = ReturnType<typeof createContainer>;
