import type { DbClient } from '../client';
import type { Prisma } from '../generated/prisma/client';

/** The only projects the public may ever see. */
const PUBLIC_WHERE = { state: 'APPROVED', visibility: 'PUBLIC' } satisfies Prisma.ProjectWhereInput;

const currentRun = {
  where: { isCurrent: true },
  take: 1,
  select: {
    readiness: true,
    metCount: true,
    standardVersion: true,
    completedAt: true,
    indicators: { select: { indicator: true, status: true }, orderBy: { indicator: 'asc' } },
  },
} satisfies Prisma.Project$assessmentRunsArgs;

/** Whitelisted public projection: adding a field here makes it public, so keep it short and deliberate. */
const publicCard = {
  slug: true,
  name: true,
  summary: true,
  category: true,
  maturity: true,
  approvedAt: true,
  sdgs: { select: { sdgId: true, sdg: { select: { code: true, title: true } } }, orderBy: { sdgId: 'asc' } },
  assessmentRuns: { ...currentRun, select: { readiness: true, metCount: true, completedAt: true } },
  // Showcase ids and kinds only (images are served by id); never the storage key. At most 12 per project.
  media: { select: { id: true, kind: true }, orderBy: [{ position: 'asc' }, { createdAt: 'asc' }] },
  // Discussion size for cards (Explore shows the count, never the conversation).
  _count: {
    select: {
      comments: {
        where: {
          removedAt: null,
          author: { status: 'ACTIVE', contributorProfile: { is: { hiddenAt: null } } },
        },
      },
    },
  },
} satisfies Prisma.ProjectSelect;

const publicProfile = {
  ...publicCard,
  problem: true,
  intendedUsers: true,
  license: true,
  links: true,
  ownerOrg: { select: { name: true, slug: true } },
  assessmentRuns: currentRun,
} satisfies Prisma.ProjectSelect;

export type PublicFilters = {
  sdgId?: number;
  category?: string;
  readinessMin?: number;
  readinessMax?: number;
  q?: string;
  /** A profile's or organization's own projects. */
  ownerUserId?: string;
  ownerOrgId?: string;
  page: number;
  pageSize: number;
};

export function createPublicProjectRepository(db: DbClient) {
  /** Full-text match ids, best first (bounded). */
  const searchIds = async (q: string) =>
    (
      await db.$queryRaw<{ id: string }[]>`
        SELECT id FROM "Project"
        WHERE state = 'APPROVED' AND visibility = 'PUBLIC' AND "searchVector" @@ websearch_to_tsquery('english', ${q})
        ORDER BY ts_rank("searchVector", websearch_to_tsquery('english', ${q})) DESC
        LIMIT 500`
    ).map((r) => r.id);

  return {
    async list(f: PublicFilters) {
      const ids = f.q ? await searchIds(f.q) : undefined;
      const readiness = f.readinessMin !== undefined || f.readinessMax !== undefined;
      const where: Prisma.ProjectWhereInput = {
        ...PUBLIC_WHERE,
        ...(ids ? { id: { in: ids } } : {}),
        ...(f.category ? { category: f.category as never } : {}),
        ...(f.ownerUserId ? { ownerUserId: f.ownerUserId, ownerOrgId: null } : {}),
        ...(f.ownerOrgId ? { ownerOrgId: f.ownerOrgId } : {}),
        ...(f.sdgId ? { sdgs: { some: { sdgId: f.sdgId } } } : {}),
        ...(readiness
          ? {
              assessmentRuns: {
                some: { isCurrent: true, readiness: { gte: f.readinessMin, lte: f.readinessMax } },
              },
            }
          : {}),
      };
      const [total, rows] = await Promise.all([
        db.project.count({ where }),
        db.project.findMany({
          where,
          select: { id: true, ...publicCard },
          orderBy: ids ? undefined : [{ approvedAt: 'desc' }, { id: 'asc' }],
          // Search results are re-ordered by rank below, so page over the ranked id list instead.
          ...(ids ? {} : { skip: (f.page - 1) * f.pageSize, take: f.pageSize }),
        }),
      ]);
      const ordered = ids
        ? rows
            .sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id))
            .slice((f.page - 1) * f.pageSize, f.page * f.pageSize)
        : rows;
      return { total, items: ordered.map(({ id: _id, ...r }) => r) };
    },
    /** Open-data export (P4.4): every public project, same whitelisted projection as the profile page. */
    dataset: () =>
      db.project.findMany({
        where: PUBLIC_WHERE,
        select: publicProfile,
        orderBy: { slug: 'asc' },
        take: 10_000,
      }),
    findBySlug: (slug: string) =>
      db.project.findFirst({ where: { ...PUBLIC_WHERE, slug }, select: publicProfile }),
    /** Slugs for sitemaps and cache revalidation. */
    /** Reports target a public page by slug; ids stay internal. */
    idBySlug: async (slug: string) =>
      (await db.project.findFirst({ where: { ...PUBLIC_WHERE, slug }, select: { id: true } }))?.id ?? null,
    /** Who owns a public project, for the owner link on its page. */
    ownerBySlug: (slug: string) =>
      db.project.findFirst({
        where: { ...PUBLIC_WHERE, slug },
        select: { ownerUserId: true, ownerOrgId: true },
      }),
    listSlugs: () => db.project.findMany({ where: PUBLIC_WHERE, select: { slug: true, updatedAt: true } }),
  };
}
export type PublicProjectRepository = ReturnType<typeof createPublicProjectRepository>;
