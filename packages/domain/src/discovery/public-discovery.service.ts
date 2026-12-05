import type { UnitOfWork } from '@pipeline/db';
import { NotFoundError } from '../shared/errors';

export const PUBLIC_PAGE_SIZE = 24;

/**
 * Public reads (no actor): approved + public projects only, through whitelisted projections. A hidden project and
 * a missing one give the same 404.
 */
export function createPublicDiscoveryService({ uow }: { uow: Pick<UnitOfWork, 'read'> }) {
  // Readiness is Pipeline's internal assessment; official DPG Registry status is separate (P3.8) and never inferred.
  const assessmentOf = (
    runs: { readiness: number | null; metCount: number | null; completedAt: Date | null }[],
  ) => {
    const r = runs[0];
    return r && r.readiness !== null
      ? {
          readiness: r.readiness,
          metCount: r.metCount ?? 0,
          outOf: 9,
          assessedAt: r.completedAt,
          kind: 'internal' as const,
        }
      : null;
  };
  return {
    async list(f: {
      q?: string;
      sdgId?: number;
      category?: string;
      readinessMin?: number;
      readinessMax?: number;
      page?: number;
    }) {
      const page = Math.max(1, Math.min(f.page ?? 1, 500));
      const q = f.q?.trim().slice(0, 200) || undefined;
      const { total, items } = await uow.read.publicProjects.list({
        ...f,
        q,
        page,
        pageSize: PUBLIC_PAGE_SIZE,
      });
      return {
        page,
        pageSize: PUBLIC_PAGE_SIZE,
        total,
        items: items.map(({ assessmentRuns, sdgs, ...p }) => ({
          ...p,
          sdgs: sdgs.map((s) => ({ id: s.sdgId, code: s.sdg.code, title: s.sdg.title })),
          assessment: assessmentOf(assessmentRuns),
        })),
      };
    },

    async getBySlug(slug: string) {
      const p = await uow.read.publicProjects.findBySlug(slug);
      if (!p) throw new NotFoundError('project.not_found');
      const { assessmentRuns, sdgs, ...rest } = p;
      const run = assessmentRuns[0];
      return {
        ...rest,
        sdgs: sdgs.map((s) => ({ id: s.sdgId, code: s.sdg.code, title: s.sdg.title })),
        assessment: assessmentOf(assessmentRuns) && {
          ...assessmentOf(assessmentRuns)!,
          standardVersion: run!.standardVersion,
          indicators: run!.indicators,
        },
        dpgRegistryStatus: null,
      };
    },
  };
}
export type PublicDiscoveryService = ReturnType<typeof createPublicDiscoveryService>;
