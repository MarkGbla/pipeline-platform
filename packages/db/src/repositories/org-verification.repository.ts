import type { DbClient } from '../client';
import type { OrgVerificationState, VerificationStatus } from '../generated/prisma/client';

export type NewOrgVerification = {
  orgId: string;
  legalName: string;
  registrationCountry: string;
  registrationNumber?: string;
  website: string;
  officialEmail: string;
  emailTokenHash: string;
  emailTokenExpiresAt: Date;
  documents: string[];
  contactName: string;
  requestedById: string;
};

export function createOrgVerificationRepository(db: DbClient) {
  return {
    /** Open requests are replaced by a new one (resubmission after "request info", or a change of details). */
    create: async (v: NewOrgVerification) => {
      await db.orgVerification.updateMany({
        where: { orgId: v.orgId, state: { in: ['PENDING', 'INFO_REQUESTED'] } },
        data: { state: 'SUPERSEDED' },
      });
      return db.orgVerification.create({ data: v, select: { id: true } });
    },
    find: (id: string) =>
      db.orgVerification.findUnique({
        where: { id },
        include: { org: { select: { id: true, name: true, type: true, verificationStatus: true } } },
      }),
    byTokenHash: (h: string) => db.orgVerification.findUnique({ where: { emailTokenHash: h } }),
    confirmEmail: (id: string, at: Date) =>
      db.orgVerification.update({
        where: { id },
        data: { emailVerifiedAt: at, emailTokenHash: null, emailTokenExpiresAt: null },
      }),
    history: (orgId: string) =>
      db.orgVerification.findMany({ where: { orgId }, orderBy: { createdAt: 'desc' }, take: 20 }),
    queue: () =>
      db.orgVerification.findMany({
        where: { state: 'PENDING' },
        orderBy: { createdAt: 'asc' },
        take: 100,
        include: { org: { select: { id: true, name: true, type: true, verificationStatus: true } } },
      }),
    latestVerified: (orgId: string) =>
      db.orgVerification.findFirst({ where: { orgId, state: 'VERIFIED' }, orderBy: { decidedAt: 'desc' } }),
    /** Applies once, from the expected state. */
    decide: async (
      id: string,
      from: OrgVerificationState,
      data: { state: OrgVerificationState; decidedById: string; decisionReason: string; decidedAt: Date },
    ) => (await db.orgVerification.updateMany({ where: { id, state: from }, data })).count === 1,
    setOrgStatus: (orgId: string, verificationStatus: VerificationStatus) =>
      db.organization.update({
        where: { id: orgId },
        data: { verificationStatus, revision: { increment: 1 } },
        select: { id: true },
      }),
  };
}
