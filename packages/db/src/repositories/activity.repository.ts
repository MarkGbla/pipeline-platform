import type { DbClient } from '../client';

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
    /** Distinct people with a verified contribution in the window. Unclaimed PRs count by GitHub account. */
    activeContributors: async (projectId: string, since: Date) => {
      const rows = await db.contribution.findMany({
        where: { projectId, status: 'VERIFIED', verifiedAt: { gte: since } },
        select: { contributorUserId: true, githubUserId: true },
      });
      return new Set(rows.map((r) => r.contributorUserId ?? `gh:${r.githubUserId}`)).size;
    },
  };
}
