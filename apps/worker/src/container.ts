import {
  createAgentRuntime,
  createAssessmentInterpreter,
  createEligibilityScreener,
  createEngineeringAdvisor,
  createProjectAssistant,
  createMatchExplainer,
  createFundingAdvisor,
  createEvidenceReviewer,
  createApplicationDrafter,
  parseAiSwitch,
} from '@pipeline/agents';
import { createPrismaClient, createUnitOfWork } from '@pipeline/db';
import {
  createAdmissionService,
  createAssessmentService,
  createEngineeringService,
  createTaskDiscoveryService,
  createAssistantService,
  createFundingService,
  createMilestoneService,
  createApplicationService,
  createRetentionService,
  createApplicationPopulationService,
  createGitHubService,
  createJobService,
  createNotificationService,
  createOutboxRelayService,
  createSdgService,
  createSummaryService,
  systemClock,
  type AgentCall,
  type AssessmentService,
} from '@pipeline/domain';
import {
  createBullJobQueue,
  createEmailProvider,
  createSigner,
  tokens,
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

  const recordRun =
    (trigger: string) =>
    async ({
      projectId,
      correlationId,
      ...call
    }: AgentCall & { projectId?: string; correlationId?: string }) =>
      (await uow.run((r) => r.agentRuns.record({ ...call, projectId, correlationId, trigger }))).id;
  let assessmentRef: AssessmentService | undefined;
  // The worker never signs or verifies browser tokens; it only processes deliveries and syncs.
  const github = createGitHubService({
    uow,
    clock: systemClock,
    github: cfg.integrations.github ? createGitHubAppClient(cfg.integrations.github) : null,
    signer: {
      sign: () => {
        throw new Error('not used in the worker');
      },
      verify: () => null,
    },
    onSynced: (projectId, sha, paths) => assessmentRef!.onRepositoryChanged(projectId, paths, sha),
  });
  const assessment = (assessmentRef = createAssessmentService({
    uow,
    clock: systemClock,
    interpreter: createAssessmentInterpreter({
      model: models.reasoning,
      provider: models.provider,
      aiSwitch,
      recordRun: recordRun('assessment'),
    }),
    syncProject: (projectId) => github.syncProject(projectId),
  }));

  const application = createApplicationService({ uow, clock: systemClock });
  const services = {
    application,
    retention: createRetentionService({ uow, clock: systemClock }),
    applicationPopulation: createApplicationPopulationService({
      uow,
      clock: systemClock,
      application,
      drafter: createApplicationDrafter({
        model: models.reasoning,
        provider: models.provider,
        aiSwitch,
        recordRun: recordRun('application.populate'),
      }),
    }),
    sdgs: createSdgService({ uow }),
    jobs: createJobService({ uow }),
    outboxRelay: createOutboxRelayService({ uow, queue, clock: systemClock }),
    summaries: createSummaryService({ uow, workflow: agents.summaryWorkflow }),
    // With AI off (AI_ENABLED=false or AI_DISABLED_AGENTS), screening and AI checks report "unavailable"; manual paths continue.
    admission: createAdmissionService({
      uow,
      clock: systemClock,
      screener: createEligibilityScreener({
        model: models.reasoning,
        provider: models.provider,
        aiSwitch,
        recordRun: recordRun('project.submitted'),
      }),
    }),
    notifications: createNotificationService({
      uow,
      email,
      appUrl: cfg.appUrl,
      clock: systemClock,
      signer: cfg.authSecret ? createSigner(cfg.authSecret) : undefined,
      readinessThreshold: cfg.readinessThreshold,
    }),
    github,
    assessment,
    funding: createFundingService({
      uow,
      clock: systemClock,
      tokens, // content hashes only (sha-256)
      advisor: createFundingAdvisor({
        model: models.reasoning,
        provider: models.provider,
        aiSwitch,
        recordRun: recordRun('funding.draft_requested'),
      }),
    }),
    milestones: createMilestoneService({
      uow,
      reviewer: createEvidenceReviewer({
        model: models.reasoning,
        provider: models.provider,
        aiSwitch,
        recordRun: recordRun('milestone.evidence_submitted'),
      }),
    }),
    assistant: createAssistantService({
      uow,
      clock: systemClock,
      assistant: createProjectAssistant({
        model: models.fast,
        provider: models.provider,
        aiSwitch,
        recordRun: recordRun('assistant.requested'),
      }),
    }),
    discovery: createTaskDiscoveryService({
      uow,
      clock: systemClock,
      explainer: createMatchExplainer({
        model: models.fast,
        provider: models.provider,
        aiSwitch,
        recordRun: recordRun('matches.explain_requested'),
      }),
    }),
    engineering: createEngineeringService({
      uow,
      advisor: createEngineeringAdvisor({
        model: models.reasoning,
        provider: models.provider,
        aiSwitch,
        recordRun: recordRun('assessment.updated'),
      }),
    }),
  };

  return {
    uow,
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
