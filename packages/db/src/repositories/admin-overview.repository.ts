import type { ProjectState } from '../generated/prisma/client';
import type { DbClient } from '../client';
import { DEAD_LETTER } from './job-record.repository';

const IN_REVIEW: ProjectState[] = ['SUBMITTED', 'SCREENING', 'UNDER_REVIEW'];
const LIVE: ProjectState[] = ['APPROVED'];
const COMMITTED = ['AGREED', 'ACTIVE', 'COMPLETED'] as const;
const day = 86400_000;

/** Platform-wide counts for the admin dashboard. Read-only; never returns emails or storage keys. */
export function createAdminOverviewRepository(db: DbClient) {
  return {
    async snapshot(now: Date) {
      const week = new Date(now.getTime() - 7 * day);
      const month = new Date(now.getTime() - 30 * day);
      const [
        inReview,
        submittedThisWeek,
        live,
        approvedThisMonth,
        contributors,
        contributorsThisMonth,
        activeContributors,
        committed,
        inDiscussion,
        readiness,
        harmFlags,
        orgVerifications,
        privacyRequests,
        reports,
        failedJobs,
      ] = await Promise.all([
        db.project.count({ where: { state: { in: IN_REVIEW } } }),
        db.project.count({ where: { state: { in: IN_REVIEW }, submittedAt: { gte: week } } }),
        db.project.count({ where: { state: { in: LIVE } } }),
        db.project.count({ where: { state: { in: LIVE }, approvedAt: { gte: month } } }),
        db.contributorProfile.count(),
        db.contributorProfile.count({ where: { createdAt: { gte: month } } }),
        db.taskAssignment.findMany({
          where: { status: 'APPROVED', createdAt: { gte: month } },
          distinct: ['userId'],
          select: { userId: true },
        }),
        db.fundingProposal.groupBy({
          by: ['currency'],
          where: { state: { in: [...COMMITTED] } },
          _sum: { proposedTotalMinor: true },
          _count: { _all: true },
        }),
        db.fundingProposal.count({ where: { state: { in: ['INTEREST', 'PROPOSED', 'NEGOTIATING'] } } }),
        db.assessmentRun.findMany({
          where: { isCurrent: true, project: { state: { in: LIVE } } },
          select: { metCount: true, readiness: true },
        }),
        db.project.count({
          where: {
            state: { in: IN_REVIEW },
            screeningReports: { some: { harmConcern: true } },
          },
        }),
        db.orgVerification.count({ where: { state: { in: ['PENDING', 'INFO_REQUESTED'] } } }),
        db.dataRequest.count({ where: { status: { in: ['OPEN', 'IN_PROGRESS'] } } }),
        db.abuseReport.count({ where: { status: 'OPEN' } }),
        db.jobRecord.count({ where: { queue: DEAD_LETTER, status: 'FAILED' } }),
      ]);
      return {
        inReview,
        submittedThisWeek,
        live,
        approvedThisMonth,
        contributors,
        contributorsThisMonth,
        activeContributors: activeContributors.length,
        committed: committed
          .filter((c) => c.currency)
          .map((c) => ({
            currency: c.currency!,
            totalMinor: c._sum.proposedTotalMinor ?? 0n,
            count: c._count._all,
          })),
        inDiscussion,
        readiness: readiness.map((r) => ({ metCount: r.metCount ?? 0, readiness: r.readiness ?? 0 })),
        attention: { harmFlags, orgVerifications, privacyRequests, reports, failedJobs },
      };
    },

    /** The review queue, oldest submission first, with the latest screening outcome and the owner's organization. */
    queue: (limit: number) =>
      db.project.findMany({
        where: { state: { in: IN_REVIEW } },
        orderBy: [{ submittedAt: 'asc' }, { createdAt: 'asc' }],
        take: limit,
        select: {
          id: true,
          name: true,
          state: true,
          submittedAt: true,
          ownerOrg: { select: { name: true } },
          screeningReports: {
            orderBy: { createdAt: 'desc' },
            take: 1,
            select: { status: true, harmConcern: true },
          },
        },
      }),

    /** Display names for audit actors and project targets (names only). */
    names: async (userIds: string[], projectIds: string[]) => {
      const [users, projects] = await Promise.all([
        db.user.findMany({ where: { id: { in: userIds } }, select: { id: true, name: true } }),
        db.project.findMany({ where: { id: { in: projectIds } }, select: { id: true, name: true } }),
      ]);
      return {
        users: new Map(users.map((u) => [u.id, u.name])),
        projects: new Map(projects.map((p) => [p.id, p.name])),
      };
    },
  };
}
export type AdminOverviewRepository = ReturnType<typeof createAdminOverviewRepository>;
