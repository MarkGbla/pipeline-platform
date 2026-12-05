import type { DbClient } from '../client';
import type { OrganizationType, OrgRole, Prisma } from '../generated/prisma/client';

const withMembers = {
  id: true,
  slug: true,
  name: true,
  type: true,
  website: true,
  description: true,
  verificationStatus: true,
  revision: true,
  createdAt: true,
  memberships: { select: { userId: true, role: true, createdAt: true } },
} satisfies Prisma.OrganizationSelect;

export function createOrganizationRepository(db: DbClient) {
  return {
    createWithOwner: (
      o: { slug: string; name: string; type: OrganizationType; website?: string; description?: string },
      ownerId: string,
    ) =>
      db.organization.create({
        data: { ...o, memberships: { create: { userId: ownerId, role: 'OWNER' } } },
        select: withMembers,
      }),
    findById: (id: string) => db.organization.findUnique({ where: { id }, select: withMembers }),
    findBySlug: (slug: string) => db.organization.findUnique({ where: { slug }, select: withMembers }),
    slugTaken: async (slug: string) => (await db.organization.count({ where: { slug } })) > 0,
    /** Optimistic concurrency: the update applies only to the revision the caller read. */
    update: async (
      id: string,
      revision: number,
      data: { name?: string; website?: string | null; description?: string | null },
    ) =>
      (
        await db.organization.updateMany({
          where: { id, revision },
          data: { ...data, revision: { increment: 1 } },
        })
      ).count === 1,
    membersWithUsers: (orgId: string) =>
      db.membership.findMany({
        where: { orgId },
        select: {
          userId: true,
          role: true,
          createdAt: true,
          user: { select: { name: true, email: true, profile: { select: { displayName: true } } } },
        },
        orderBy: { createdAt: 'asc' },
      }),
    listForUser: (userId: string) =>
      db.membership.findMany({
        where: { userId },
        select: {
          role: true,
          org: { select: { id: true, slug: true, name: true, type: true, verificationStatus: true } },
        },
      }),
    funderOrgsForUser: (userId: string) =>
      db.membership.findMany({
        where: { userId, org: { type: 'FUNDER' } },
        select: { role: true, org: { select: { verificationStatus: true } } },
      }),
    addMember: (orgId: string, userId: string, role: OrgRole) =>
      db.membership.create({ data: { orgId, userId, role }, select: { id: true } }),
    setRole: (orgId: string, userId: string, role: OrgRole) =>
      db.membership.update({
        where: { orgId_userId: { orgId, userId } },
        data: { role },
        select: { id: true },
      }),
    removeMember: async (orgId: string, userId: string) =>
      (await db.membership.deleteMany({ where: { orgId, userId } })).count,
    countOwners: (orgId: string) => db.membership.count({ where: { orgId, role: 'OWNER' } }),
    /** Serializes membership changes for one org inside a transaction (owner invariant). */
    lock: (orgId: string) => db.$queryRaw`SELECT id FROM "Organization" WHERE id = ${orgId}::uuid FOR UPDATE`,
  };
}
export type OrganizationRepository = ReturnType<typeof createOrganizationRepository>;
