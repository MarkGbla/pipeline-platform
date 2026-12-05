import 'server-only';
import { createAuthAdapter, createPrismaClient, createUnitOfWork } from '@pipeline/db';
import {
  createAccessService,
  createAdmissionService,
  createAssessmentService,
  createTaskService,
  createContributorService,
  createContributionService,
  createTaskDiscoveryService,
  createNotificationService,
  createAssistantService,
  createModerationService,
  createActivityService,
  createJobMonitorService,
  createOrgVerificationService,
  createFundingService,
  createMilestoneService,
  createRewardService,
  createApplicationService,
  createApplicationPopulationService,
  createExternalApplicationService,
  createRateLimitService,
  createPrivacyService,
  createExportService,
  createPublicDiscoveryService,
  createInvitationService,
  createProjectService,
  createProjectMediaService,
  createAuditService,
  createGitHubService,
  createIdentityService,
  createJobService,
  createOrganizationService,
  createSdgService,
  createSummaryService,
  systemClock,
  type SecretBox,
} from '@pipeline/domain';
// Subpath imports keep worker-only code (BullMQ, Mastra, AI SDK) out of the web bundle.
import { loadIntegrationsConfig } from '@pipeline/integrations/config';
import { createEmailProvider } from '@pipeline/integrations/email';
import { createGitHubAppClient } from '@pipeline/integrations/github';
import { createSharpImageNormalizer } from '@pipeline/integrations/images';
import { createS3ObjectStorage } from '@pipeline/integrations/storage';
import {
  createGitHubWebhookVerifier,
  createSecretBox,
  createSigner,
  createTotp,
  tokens,
} from '@pipeline/integrations/security';

// The web composition root: the only place that builds the Prisma client, unit of work, adapters and services.
function build() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set');
  const integrations = loadIntegrationsConfig(process.env);
  const prisma = createPrismaClient(url);
  const uow = createUnitOfWork(prisma);
  const clock = systemClock;
  const email = createEmailProvider(integrations.email);
  const storage = createS3ObjectStorage(integrations.storage);
  const appUrl = process.env.APP_URL ?? process.env.AUTH_URL ?? 'http://localhost:3000';
  // Lazy, so a missing ENCRYPTION_KEY only breaks TOTP, not every request.
  let box: SecretBox | undefined;
  const secretBox: SecretBox = {
    seal: (p) => (box ??= createSecretBox(process.env.ENCRYPTION_KEY ?? '')).seal(p),
    open: (s) => (box ??= createSecretBox(process.env.ENCRYPTION_KEY ?? '')).open(s),
  };
  const gh = integrations.github;
  const github = createGitHubService({
    uow,
    clock,
    github: gh ? createGitHubAppClient(gh) : null,
    // Lazy-safe: AUTH_SECRET is required by Auth.js anyway; the fallback only keeps builds working.
    signer: createSigner(process.env.AUTH_SECRET ?? 'dev-only-insecure-signer-secret'),
    verifier: createGitHubWebhookVerifier(gh?.webhookSecret ?? ''),
    appSlug: gh?.slug,
  });
  const organizations = createOrganizationService({ uow, clock, tokens, email, appUrl });
  const projects = createProjectService({ uow, clock, tokens, email, appUrl });
  // No screener in the web process: screening runs in the worker.
  const admission = createAdmissionService({ uow, clock });
  const application = createApplicationService({ uow, clock });
  return {
    prisma,
    uow,
    authAdapter: createAuthAdapter(prisma),
    email,
    storage,
    services: {
      sdgs: createSdgService({ uow }),
      jobs: createJobService({ uow }),
      summaries: createSummaryService({ uow }),
      identity: createIdentityService({ uow, clock, totp: createTotp(), secretBox }),
      access: createAccessService({ uow, clock }),
      audit: createAuditService({ uow }),
      organizations,
      projects,
      projectMedia: createProjectMediaService({
        uow,
        clock,
        storage,
        images: createSharpImageNormalizer(),
      }),
      admission,
      moderation: createModerationService({ uow, clock, admission }),
      activity: createActivityService({ uow, clock }),
      jobMonitor: createJobMonitorService({ uow, clock }),
      orgVerification: createOrgVerificationService({ uow, clock, tokens, email, appUrl }),
      funding: createFundingService({ uow, clock, tokens }),
      milestones: createMilestoneService({ uow }),
      rewards: createRewardService({ uow, clock }),
      application,
      applicationPopulation: createApplicationPopulationService({ uow, clock, application }),
      externalApplication: createExternalApplicationService({ uow, clock, application }),
      rateLimits: createRateLimitService({ uow, clock }),
      privacy: createPrivacyService({ uow, clock }),
      exports: createExportService({ uow, clock, appUrl }),
      invitations: createInvitationService({ uow, tokens, organizations, projects }),
      github,
      // No interpreter or sync here: runs execute in the worker.
      assessment: createAssessmentService({ uow, clock }),
      tasks: createTaskService({ uow, clock }),
      contributors: createContributorService({ uow, clock }),
      contributions: createContributionService({ uow, clock }),
      discovery: createTaskDiscoveryService({ uow, clock }),
      // Web side: asks and reads; the worker answers.
      assistant: createAssistantService({ uow, clock }),
      // Web side: inbox, preferences, unsubscribe and bounces. Emails are sent by the worker.
      notifications: createNotificationService({
        uow,
        clock,
        appUrl,
        signer: createSigner(process.env.AUTH_SECRET ?? 'dev-only-insecure-signer-secret'),
      }),
      publicDiscovery: createPublicDiscoveryService({ uow }),
    },
  };
}
export type Container = ReturnType<typeof build>;

// One instance per server process. In dev it survives hot reloads (one Prisma pool), but is rebuilt when this module
// itself is reloaded, so newly added services appear without restarting `pnpm dev`.
const g = globalThis as { __pipelineContainer?: { build: typeof build; container: Container } };
export const getContainer = (): Container => {
  if (g.__pipelineContainer?.build !== build) {
    void g.__pipelineContainer?.container?.prisma.$disconnect().catch(() => undefined);
    g.__pipelineContainer = { build, container: build() };
  }
  return g.__pipelineContainer.container;
};
