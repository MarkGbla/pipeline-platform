import { createAgentRuntime, createEligibilityScreener, parseAiSwitch } from '@pipeline/agents';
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
  // shortcut: env-only kill switch, needs a restart to flip; move to an admin-settable flag if ops need it live.
  const aiSwitch = parseAiSwitch(process.env);
  const agents = createAgentRuntime({ models, storage: { connectionString: cfg.databaseUrl } });
  const email = createEmailProvider(cfg.integrations.email);

  const services = {
    sdgs: createSdgService({ uow }),
    jobs: createJobService({ uow }),
    outboxRelay: createOutboxRelayService({ uow, queue, clock: systemClock }),
    summaries: createSummaryService({ uow, workflow: agents.summaryWorkflow }),
    // With AI off (AI_ENABLED=false or AI_DISABLED_AGENTS), screening reports "unavailable" and review continues.
    admission: createAdmissionService({
      uow,
      clock: systemClock,
      screener: createEligibilityScreener({
        model: models.reasoning,
        provider: models.provider,
        aiSwitch,
        recordRun: async ({ projectId, correlationId, ...call }) =>
          (
            await uow.run((r) =>
              r.agentRuns.record({ ...call, projectId, correlationId, trigger: 'project.submitted' }),
            )
          ).id,
      }),
    }),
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
