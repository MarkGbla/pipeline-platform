import type { DbClient } from '../client';
import type {
  DisbursementState,
  MilestoneDecision,
  MilestoneState,
  PaymentRecordStatus,
  Prisma,
} from '../generated/prisma/client';

const detail = {
  evidence: { orderBy: { createdAt: 'desc' } },
  reviews: { orderBy: { createdAt: 'desc' } },
  disbursements: { orderBy: { createdAt: 'desc' } },
} satisfies Prisma.MilestoneInclude;

export type MilestoneSnapshot = {
  position: number;
  agreementId: string;
  title: string;
  deliverables: string[];
  acceptanceCriteria: string[];
  allocationMinor: bigint;
  currency: string;
  ruleIds: string[];
  taskIds: string[];
  public: boolean;
};

export function createMilestoneRepository(db: DbClient) {
  return {
    /** Apply an activated agreement version: update terms by position, keep states, mark dropped positions removed. */
    async materialize(proposalId: string, items: MilestoneSnapshot[], at: Date) {
      for (const m of items)
        await db.milestone.upsert({
          where: { proposalId_position: { proposalId, position: m.position } },
          create: { proposalId, ...m },
          update: { ...m, removedAt: null, revision: { increment: 1 } },
        });
      await db.milestone.updateMany({
        where: { proposalId, position: { gte: items.length }, removedAt: null },
        data: { removedAt: at },
      });
    },
    forProposal: (proposalId: string) =>
      db.milestone.findMany({
        where: { proposalId, removedAt: null },
        orderBy: { position: 'asc' },
        include: detail,
      }),
    find: (id: string) => db.milestone.findUnique({ where: { id }, include: detail }),
    lock: (id: string) => db.$queryRaw`SELECT id FROM "Milestone" WHERE id = ${id}::uuid FOR UPDATE`,
    setState: async (id: string, from: MilestoneState, to: MilestoneState) =>
      (
        await db.milestone.updateMany({
          where: { id, state: from },
          data: { state: to, revision: { increment: 1 } },
        })
      ).count === 1,
    setPaymentStatus: (id: string, paymentStatus: PaymentRecordStatus) =>
      db.milestone.update({ where: { id }, data: { paymentStatus }, select: { id: true } }),
    addEvidence: (e: {
      milestoneId: string;
      submittedById: string;
      note: string;
      links: string[];
      contributionIds: string[];
    }) => db.milestoneEvidence.create({ data: e, select: { id: true } }),
    findEvidence: (id: string) =>
      db.milestoneEvidence.findUnique({ where: { id }, include: { milestone: true } }),
    setAiReview: (id: string, aiReview: Prisma.InputJsonValue) =>
      db.milestoneEvidence.update({ where: { id }, data: { aiReview }, select: { id: true } }),
    addReview: (r: {
      milestoneId: string;
      evidenceId?: string;
      reviewerId: string;
      decision: MilestoneDecision;
      rationale: string;
      aiShown: boolean;
    }) => db.milestoneReview.create({ data: r, select: { id: true } }),
    addDisbursement: (d: {
      milestoneId: string;
      amountMinor: bigint;
      currency: string;
      paidOn: Date;
      reference: string;
      recordedById: string;
    }) => db.externalDisbursement.create({ data: d, select: { id: true } }),
    findDisbursement: (id: string) =>
      db.externalDisbursement.findUnique({ where: { id }, include: { milestone: true } }),
    respondDisbursement: async (
      id: string,
      data: { state: DisbursementState; respondedById: string; responseNote?: string },
    ) => (await db.externalDisbursement.updateMany({ where: { id, state: 'RECORDED' }, data })).count === 1,
    /** Public profile: titles and states of milestones both parties marked shareable, on active/completed agreements. */
    publicForProject: (projectId: string) =>
      db.milestone.findMany({
        where: {
          public: true,
          removedAt: null,
          proposal: { projectId, state: { in: ['ACTIVE', 'COMPLETED'] } },
        },
        orderBy: [{ proposalId: 'asc' }, { position: 'asc' }],
        select: { id: true, title: true, state: true },
      }),
  };
}
