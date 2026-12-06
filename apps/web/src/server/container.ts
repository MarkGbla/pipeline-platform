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
  createAdminOverviewService,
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
  createOwnerService,
  createCommentService,
  createProjectUpdateService,
  createAvatarService,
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
      adminOverview: createAdminOverviewService({ uow, clock }),
      orgVerification: createOrgVerificationService({ uow, clock, tokens, email, appUrl }),
      funding: createFundingService({ uow, clock, tokens }),
      milestones: createMilestoneService({ uow }),
      rewards: createRewardService({ uow, clock }),
      application,
      applicationPopulation: createApplicationPopulationService({ uow, clock, application }),
      externalApplication: createExternalApplicationService({ uow, clock, application }),
      rateLimits: createRateLimitService({ uow, clock }),
      privacy: createPrivacyService({
        uow,
        clock,
        avatars: createAvatarService({ uow, storage, images: createSharpImageNormalizer() }),
      }),
      avatars: createAvatarService({ uow, storage, images: createSharpImageNormalizer() }),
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
      publicDiscovery: createPublicDiscoveryService({ uow, clock }),
      comments: createCommentService({ uow, clock }),
      projectUpdates: createProjectUpdateService({ uow, clock }),
      owners: createOwnerService({ uow, clock, discovery: createPublicDiscoveryService({ uow, clock }) }),
    },
  };
}
export type Container = ReturnType<typeof build>;

// Production: one instance per server process, even when Next loads this module more than once.
// Dev: one per version of this module, so services added by a hot reload appear without restarting `pnpm dev`
// (Next may hold several copies at once, so old ones are kept, never closed).
// shortcut: each reload of this file leaves its old Prisma pool open until the dev server restarts; fine for dev.
const g = globalThis as {
  __pipelineContainer?: Container;
  __pipelineDevContainers?: Map<typeof build, Container>;
};
export const getContainer = (): Container => {
  if (process.env.NODE_ENV === 'production') return (g.__pipelineContainer ??= build());
  const byVersion = (g.__pipelineDevContainers ??= new Map());
  let c = byVersion.get(build);
  if (!c) byVersion.set(build, (c = build()));
  return c;
};
