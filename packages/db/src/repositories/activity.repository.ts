import type { DbClient } from '../client';

/** Merged PRs from GitHub accounts not yet linked to Pipeline are real work too; revoked ones are not. */
const COUNTED: ('VERIFIED' | 'UNCLAIMED')[] = ['VERIFIED', 'UNCLAIMED'];

/** Read-only queries for project activity feeds and contributor counts (P2.10). */
export function createActivityRepository(db: DbClient) {
  return {
    taskEvents: (projectId: string, opts: { acceptedOnly?: boolean; take?: number } = {}) =>
      db.taskEvent.findMany({
        where: { task: { projectId }, ...(opts.acceptedOnly ? { toState: 'ACCEPTED' } : {}) },
        orderBy: { createdAt: 'desc' },
        take: opts.take ?? 30,
        select: {
          id: true,
          kind: true,
          toState: true,
          createdAt: true,
          actorUserId: true,
          task: { select: { id: true, title: true } },
        },
      }),
    completedRuns: (projectId: string, take = 10) =>
      db.assessmentRun.findMany({
        where: { projectId, status: 'COMPLETED' },
        orderBy: { completedAt: 'desc' },
        take,
        select: { id: true, readiness: true, completedAt: true, targetRules: true },
      }),
    contributions: (projectId: string, take = 30) =>
      db.contribution.findMany({
        where: { projectId, status: 'VERIFIED' },
        orderBy: { verifiedAt: 'desc' },
        take,
        select: {
          id: true,
          title: true,
          type: true,
          verifiedAt: true,
          contributorUserId: true,
          githubLogin: true,
          publicAttribution: true,
        },
      }),
    /** Everyone with a verified contribution here, newest first, with what a public avatar stack may show. */
    contributorPeople: async (projectId: string) => {
      const rows = await db.contribution.findMany({
        where: { projectId, status: { in: COUNTED } },
        orderBy: { verifiedAt: 'desc' },
        select: {
          contributorUserId: true,
          githubUserId: true,
          githubLogin: true,
          publicAttribution: true,
          verifiedAt: true,
        },
      });
      const ids = [...new Set(rows.map((r) => r.contributorUserId).filter((x): x is string => !!x))];
      const users = await db.user.findMany({
        where: { id: { in: ids } },
        select: {
          id: true,
          image: true,
          status: true,
          profile: { select: { avatarUrl: true, showAvatar: true } },
          contributorProfile: { select: { handle: true, publicAttribution: true, hiddenAt: true } },
        },
      });
      return { rows, users };
    },
    /** Distinct people with a verified contribution in the window. Unclaimed PRs count by GitHub account. */
    activeContributors: async (projectId: string, since: Date) => {
      const rows = await db.contribution.findMany({
        where: { projectId, status: { in: COUNTED }, verifiedAt: { gte: since } },
        select: { contributorUserId: true, githubUserId: true },
      });
      return new Set(rows.map((r) => r.contributorUserId ?? `gh:${r.githubUserId}`)).size;
    },
  };
}
