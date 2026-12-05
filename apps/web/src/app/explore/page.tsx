import { PublicProjectsQuery } from '@pipeline/contracts';
import { ANONYMOUS } from '@pipeline/domain';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { ProjectCard } from '@/components/project-card';
import { Button } from '@/components/ui/button';
import { getContainer } from '@/server/container';

const CATEGORIES = ['OPEN_SOFTWARE', 'OPEN_CONTENT', 'OPEN_DATA', 'OPEN_AI_MODEL'] as const;
const READINESS = {
  any: {},
  '50': { readinessMin: 50 },
  '78': { readinessMin: 78 },
  '100': { readinessMin: 100 },
} as const;

export default async function Explore({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const t = await getTranslations('Public');
  const raw = await searchParams;
  const parsed = PublicProjectsQuery.safeParse(raw);
  const q = parsed.success ? parsed.data : {};
  const ready = (raw.ready ?? 'any') as keyof typeof READINESS;
  const c = getContainer().services;
  const [res, sdgs] = await Promise.all([
    c.publicDiscovery.list({ ...q, sdgId: q.sdg, ...(READINESS[ready] ?? {}) }),
    c.sdgs.list(ANONYMOUS),
  ]);
  const pages = Math.max(1, Math.ceil(res.total / res.pageSize));
  const pageHref = (n: number) => `?${new URLSearchParams({ ...raw, page: String(n) })}`;
  const field = 'rounded-md border bg-background px-2 py-1 text-sm';
  return (
    <main className="mx-auto max-w-5xl px-6 py-8">
      <h1 className="text-2xl font-semibold">{t('exploreTitle')}</h1>
      <form role="search" className="mt-4 flex flex-wrap items-end gap-3" action="/explore">
        <label className="flex flex-col gap-1 text-sm">
          {t('search')}
          <input name="q" type="search" defaultValue={q.q ?? ''} className={`${field} w-64`} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          {t('sdg')}
          <select name="sdg" defaultValue={q.sdg ?? ''} className={field}>
            <option value="">{t('any')}</option>
            {sdgs.map((s) => (
              <option key={s.id} value={s.id}>
                {s.code} {s.title}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          {t('category')}
          <select name="category" defaultValue={q.category ?? ''} className={field}>
            <option value="">{t('any')}</option>
            {CATEGORIES.map((k) => (
              <option key={k} value={k}>
                {t(`categories.${k}`)}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          {t('readiness')}
          <select name="ready" defaultValue={ready} className={field}>
            {Object.keys(READINESS).map((k) => (
              <option key={k} value={k}>
                {t(`readinessFilter.${k}`)}
              </option>
            ))}
          </select>
        </label>
        <Button type="submit">{t('apply')}</Button>
      </form>
      <p className="mt-6 text-sm text-muted-foreground" aria-live="polite">
        {t('results', { count: res.total })}
      </p>
      <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {res.items.map((p) => (
          <ProjectCard key={p.slug} p={p} />
        ))}
      </div>
      {pages > 1 && (
        <nav aria-label={t('pagination')} className="mt-6 flex gap-3 text-sm">
          {res.page > 1 && <Link href={pageHref(res.page - 1)}>{t('prev')}</Link>}
          <span>{t('pageOf', { page: res.page, pages })}</span>
          {res.page < pages && <Link href={pageHref(res.page + 1)}>{t('next')}</Link>}
        </nav>
      )}
    </main>
  );
}
