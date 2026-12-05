import type { DbClient } from '../client';
import type { RewardSource, RewardState } from '../generated/prisma/client';

const LIVE: RewardState[] = ['PROPOSED', 'COMMITTED', 'EXTERNALLY_RECORDED'];

export function createRewardRepository(db: DbClient) {
  return {
    create: (c: {
      projectId: string;
      taskId: string;
      contributorUserId?: string;
      amountMinor: bigint;
      currency: string;
      source: RewardSource;
      milestoneId?: string;
      createdById: string;
    }) => db.rewardCommitment.create({ data: c, select: { id: true } }),
    find: (id: string) => db.rewardCommitment.findUnique({ where: { id } }),
    forProject: (projectId: string) =>
      db.rewardCommitment.findMany({ where: { projectId }, orderBy: { createdAt: 'desc' } }),
    liveForTasks: (taskIds: string[]) =>
      db.rewardCommitment.findMany({ where: { taskId: { in: taskIds }, state: { in: LIVE } } }),
    /** A task holds at most one live commitment (no double counting). Call under the project lock. */
    liveForTask: (taskId: string) =>
      db.rewardCommitment.findFirst({ where: { taskId, state: { in: LIVE } } }),
    /** Sums of live commitments against a budget. Call under the project lock. */
    committedAgainst: async (
      where: { milestoneId: string } | { projectId: string; source: 'OWNER_SPONSORED' },
    ) =>
      (
        await db.rewardCommitment.aggregate({
          where: { ...where, state: { in: LIVE } },
          _sum: { amountMinor: true },
        })
      )._sum.amountMinor ?? 0n,
    setState: async (
      id: string,
      from: RewardState,
      data: { state: RewardState; decidedById: string; note?: string },
    ) => (await db.rewardCommitment.updateMany({ where: { id, state: from }, data })).count === 1,
    setSponsorship: (
      projectId: string,
      data: {
        sponsorshipEnabled?: boolean;
        sponsorshipBudgetMinor?: bigint | null;
        sponsorshipCurrency?: string | null;
      },
    ) => db.project.update({ where: { id: projectId }, data, select: { id: true } }),
    sponsorship: (projectId: string) =>
      db.project.findUnique({
        where: { id: projectId },
        select: { sponsorshipEnabled: true, sponsorshipBudgetMinor: true, sponsorshipCurrency: true },
      }),
  };
}
