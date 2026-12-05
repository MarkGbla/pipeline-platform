import type { DbClient } from '../client';
import type { AgreementParty, FundingState, Prisma } from '../generated/prisma/client';

const detail = {
  funderOrg: {
    select: {
      id: true,
      name: true,
      type: true,
      verificationStatus: true,
      memberships: { select: { userId: true, role: true } },
    },
  },
  project: {
    select: {
      id: true,
      name: true,
      slug: true,
      state: true,
      visibility: true,
      members: { select: { userId: true, role: true } },
    },
  },
  agreements: { orderBy: { version: 'desc' }, include: { approvals: true } },
} satisfies Prisma.FundingProposalInclude;
export type FundingDetail = Prisma.FundingProposalGetPayload<{ include: typeof detail }>;

export type NewAgreement = {
  proposalId: string;
  version: number;
  contentHash: string;
  terms: string;
  totalMinor: bigint;
  currency: string;
  milestones: Prisma.InputJsonValue;
  createdById: string;
};

export function createFundingRepository(db: DbClient) {
  return {
    create: (p: { funderOrgId: string; projectId: string; notes: string; createdById: string }) =>
      db.fundingProposal.create({ data: p, select: { id: true } }),
    find: (id: string) => db.fundingProposal.findUnique({ where: { id }, include: detail }),
    lock: (id: string) => db.$queryRaw`SELECT id FROM "FundingProposal" WHERE id = ${id}::uuid FOR UPDATE`,
    forProject: (projectId: string) =>
      db.fundingProposal.findMany({
        where: { projectId },
        orderBy: { updatedAt: 'desc' },
        include: { funderOrg: { select: { name: true } } },
      }),
    forOrg: (orgId: string) =>
      db.fundingProposal.findMany({
        where: { funderOrgId: orgId },
        orderBy: { updatedAt: 'desc' },
        include: { project: { select: { name: true, slug: true } } },
      }),
    /** Optimistic on revision: one writer per state change. */
    update: async (
      id: string,
      revision: number,
      data: Partial<{
        state: FundingState;
        currency: string;
        proposedTotalMinor: bigint;
        activeAgreementId: string;
        cancelReason: string;
      }>,
    ) =>
      (
        await db.fundingProposal.updateMany({
          where: { id, revision },
          data: { ...data, revision: { increment: 1 } },
        })
      ).count === 1,
    addAgreement: (a: NewAgreement) =>
      db.fundingAgreement.create({ data: a, select: { id: true, version: true, contentHash: true } }),
    createDraft: (d: { proposalId: string; requestedById: string; currency: string; totalMinor: bigint }) =>
      db.fundingDraft.create({ data: d, select: { id: true } }),
    findDraft: (id: string) => db.fundingDraft.findUnique({ where: { id } }),
    latestDraft: (proposalId: string) =>
      db.fundingDraft.findFirst({ where: { proposalId }, orderBy: { createdAt: 'desc' } }),
    finishDraft: (
      id: string,
      data: {
        status: 'DONE' | 'FAILED';
        source?: string;
        milestones?: Prisma.InputJsonValue;
        error?: string;
      },
    ) => db.fundingDraft.updateMany({ where: { id, status: 'PENDING' }, data }),
    approve: (a: {
      agreementId: string;
      party: AgreementParty;
      approverUserId: string;
      contentHash: string;
    }) =>
      db.agreementApproval
        .createManyAndReturn({ data: [a], skipDuplicates: true, select: { id: true } })
        .then((r) => r[0] ?? null),
  };
}
