import type { DbClient } from '../client';

/**
 * P4.4 owner export: one project's own data, private parts included. Other people appear only as user ids and roles:
 * no names, emails or invitations, and no credentials (the GitHub App holds none per repository).
 */
export function createPortabilityRepository(db: DbClient) {
  return {
    projectBundle: async (projectId: string) => {
      const project = await db.project.findUnique({
        where: { id: projectId },
        include: {
          sdgs: true,
          members: { select: { userId: true, role: true, createdAt: true } },
          setting: true,
          repositories: { include: { inventory: true } },
          attestations: true,
          attestationAnswers: true,
          screeningReports: true,
          admissionReviews: true,
          assessmentRuns: { include: { indicators: true, rules: true }, orderBy: { createdAt: 'asc' } },
          evidence: true,
          overrides: true,
          tasks: { include: { indicators: true, events: true } },
          contributions: { include: { corrections: true } },
          fundingProposals: {
            include: {
              funderOrg: { select: { name: true, slug: true } },
              agreements: { include: { approvals: true } },
              milestones: { include: { evidence: true, reviews: true, disbursements: true } },
            },
          },
          rewardCommitments: true,
          applicationDraft: {
            include: {
              formVersion: { select: { version: true } },
              answers: { include: { revisions: true } },
            },
          },
          externalApplication: true,
          registryVerifications: true,
        },
      });
      return { project };
    },
  };
}
