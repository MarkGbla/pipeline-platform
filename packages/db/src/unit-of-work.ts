import type { DbClient, PrismaClient } from './client';
import { createAdminOverviewRepository } from './repositories/admin-overview.repository';
import { createAccessGrantRepository } from './repositories/access-grant.repository';
import { createAdmissionRepository } from './repositories/admission.repository';
import { createProjectRepository } from './repositories/project.repository';
import { createProjectMediaRepository } from './repositories/project-media.repository';
import { createAgentRunRepository } from './repositories/agent-run.repository';
import { createGitHubRepository } from './repositories/github.repository';
import { createAssessmentRepository } from './repositories/assessment.repository';
import { createPublicProjectRepository } from './repositories/public-project.repository';
import { createOwnerRepository } from './repositories/owner.repository';
import { createInvitationRepository } from './repositories/invitation.repository';
import { createOrganizationRepository } from './repositories/organization.repository';
import { createAuditRepository } from './repositories/audit.repository';
import { createJobRecordRepository } from './repositories/job-record.repository';
import { createOutboxRepository } from './repositories/outbox.repository';
import { createTaskRepository } from './repositories/task.repository';
import { createContributorRepository } from './repositories/contributor.repository';
import { createRateLimitRepository } from './repositories/rate-limit.repository';
import { createNotificationRepository } from './repositories/notification.repository';
import { createAssistantRepository } from './repositories/assistant.repository';
import { createModerationRepository } from './repositories/moderation.repository';
import { createCommentRepository } from './repositories/comment.repository';
import { createProjectUpdateRepository } from './repositories/project-update.repository';
import { createActivityRepository } from './repositories/activity.repository';
import { createOrgVerificationRepository } from './repositories/org-verification.repository';
import { createFundingRepository } from './repositories/funding.repository';
import { createMilestoneRepository } from './repositories/milestone.repository';
import {
  createApplicationRepository,
  createExternalApplicationRepository,
} from './repositories/application.repository';
import { createPlatformAdminRepository } from './repositories/platform-admin';
import { createPortabilityRepository } from './repositories/portability.repository';
import { createPrivacyRepository } from './repositories/privacy.repository';
import { createRewardRepository } from './repositories/reward.repository';
import { createSdgRepository } from './repositories/sdg.repository';
import { createSessionRepository } from './repositories/session.repository';
import { createUserRepository } from './repositories/user.repository';

export const createRepositories = (db: DbClient) => ({
  sdgs: createSdgRepository(db),
  outbox: createOutboxRepository(db),
  audit: createAuditRepository(db),
  jobs: createJobRecordRepository(db),
  agentRuns: createAgentRunRepository(db),
  sessions: createSessionRepository(db),
  users: createUserRepository(db),
  accessGrants: createAccessGrantRepository(db),
  organizations: createOrganizationRepository(db),
  invitations: createInvitationRepository(db),
  projects: createProjectRepository(db),
  projectMedia: createProjectMediaRepository(db),
  admission: createAdmissionRepository(db),
  github: createGitHubRepository(db),
  assessment: createAssessmentRepository(db),
  publicProjects: createPublicProjectRepository(db),
  owners: createOwnerRepository(db),
  tasks: createTaskRepository(db),
  contributors: createContributorRepository(db),
  rateLimits: createRateLimitRepository(db),
  notifications: createNotificationRepository(db),
  assistant: createAssistantRepository(db),
  moderation: createModerationRepository(db),
  comments: createCommentRepository(db),
  projectUpdates: createProjectUpdateRepository(db),
  activity: createActivityRepository(db),
  orgVerifications: createOrgVerificationRepository(db),
  funding: createFundingRepository(db),
  milestones: createMilestoneRepository(db),
  rewards: createRewardRepository(db),
  privacy: createPrivacyRepository(db),
  portability: createPortabilityRepository(db),
  platformAdmins: createPlatformAdminRepository(db),
  application: createApplicationRepository(db),
  externalApplication: createExternalApplicationRepository(db),
  adminOverview: createAdminOverviewRepository(db),
});
export type Repositories = ReturnType<typeof createRepositories>;

export const createUnitOfWork = (prisma: PrismaClient) => ({
  read: createRepositories(prisma),
  run: <T>(fn: (r: Repositories) => Promise<T>) => prisma.$transaction((tx) => fn(createRepositories(tx))),
});
export type UnitOfWork = ReturnType<typeof createUnitOfWork>;
