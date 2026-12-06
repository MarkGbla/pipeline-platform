import type { DbClient } from '../client';

/** Who owns projects: the public profile behind an owner, and the admin directory of every owner. */
export function createOwnerRepository(db: DbClient) {
  return {
    /** The public face of a person who owns projects: their portfolio handle and what they chose to publish. */
    person: (userId: string) =>
      db.user.findUnique({
        where: { id: userId },
        select: {
          status: true,
          image: true,
          profile: { select: { displayName: true, avatarUrl: true, showAvatar: true } },
          contributorProfile: { select: { handle: true, publicFields: true, hiddenAt: true } },
        },
      }),
    /**
     * Public pages for the sitemap: profiles that publish something (active, not hidden), and organizations that
     * are verified or run a public project. Same rules as the pages themselves.
     */
    indexable: async () => {
      const [people, orgs] = await Promise.all([
        db.contributorProfile.findMany({
          where: { hiddenAt: null, publicFields: { isEmpty: false }, user: { status: 'ACTIVE' } },
          select: { handle: true, updatedAt: true },
          take: 20_000,
        }),
        db.organization.findMany({
          where: {
            OR: [
              { verificationStatus: 'VERIFIED' },
              { projects: { some: { state: 'APPROVED', visibility: 'PUBLIC' } } },
            ],
          },
          select: { slug: true, updatedAt: true },
          take: 20_000,
        }),
      ]);
      return { people, orgs };
    },
    /** Admin directory: every project in any state with its owner, newest first. */
    directory: async () => {
      const projects = await db.project.findMany({
        orderBy: { createdAt: 'desc' },
        take: 2000,
        select: {
          id: true,
          slug: true,
          name: true,
          state: true,
          createdAt: true,
          ownerUserId: true,
          ownerOrg: { select: { id: true, slug: true, name: true, type: true, verificationStatus: true } },
        },
      });
      const ids = [...new Set(projects.map((p) => p.ownerUserId).filter((x): x is string => !!x))];
      const users = await db.user.findMany({
        where: { id: { in: ids } },
        select: {
          id: true,
          email: true,
          status: true,
          createdAt: true,
          profile: { select: { displayName: true } },
          contributorProfile: { select: { handle: true } },
        },
      });
      return { projects, users };
    },
  };
}
