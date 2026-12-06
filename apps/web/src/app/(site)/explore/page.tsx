import { PublicProjectsQuery } from '@pipeline/contracts';
import { ANONYMOUS } from '@pipeline/domain';
import Link from 'next/link';
import { getFormatter, getTranslations } from 'next-intl/server';
import { ProjectCard } from '@/components/project-card';
import { Search } from 'lucide-react';
import { Reveal } from '@/components/motion';
import { Button, buttonVariants } from '@/components/ui/button';
import { getContainer } from '@/server/container';
import { contributorsBySlug } from '@/server/contributors';
import { PipeMosaic } from '@/components/brand/pipe-mosaic';
import { EmptyState } from '@/components/empty-state';
import { staticMeta } from '@/lib/seo';

export const generateMetadata = () => staticMeta('explore', '/explore');

const CATEGORIES = ['OPEN_SOFTWARE', 'OPEN_CONTENT', 'OPEN_DATA', 'OPEN_AI_MODEL'] as const;
const READINESS = {
  any: {},
  '50': { readinessMin: 50 },
  '78': { readinessMin: 78 },
  '100': { readinessMin: 100 },
} as const;

export default async function Explore({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const t = await getTranslations('Public');
  const te = await getTranslations('Explore');
  const format = await getFormatter();
  const raw = await searchParams;
  const parsed = PublicProjectsQuery.safeParse(raw);
  const q = parsed.success ? parsed.data : {};
  const ready = (raw.ready ?? 'any') as keyof typeof READINESS;
  const c = getContainer().services;
  const [res, sdgs] = await Promise.all([
    c.publicDiscovery.list({ ...q, sdgId: q.sdg, ...(READINESS[ready] ?? {}) }),
    c.sdgs.list(ANONYMOUS),
  ]);
  const people = await contributorsBySlug(res.items.map((p) => p.slug));
  const pulse = (p: (typeof res.items)[number]) => ({
    accepted: p.approvedAt ? te('accepted', { when: format.relativeTime(p.approvedAt) }) : undefined,
    active: p.recentContributions ? te('recentContributions', { count: p.recentContributions }) : undefined,
  });
  const pages = Math.max(1, Math.ceil(res.total / res.pageSize));
  const pageHref = (n: number) => `?${new URLSearchParams({ ...raw, page: String(n) })}`;
  const field = 'field';
  return (
    <main>
      <header className="border-b border-border">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-5 pt-14 pb-10 sm:px-8 sm:pt-20 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
          <div>
            <h1 className="animate-rise text-4xl font-medium tracking-[-0.03em] sm:text-6xl">
              {t('exploreTitle')}
            </h1>
            <p className="mt-4 max-w-[60ch] animate-rise text-lg text-muted-foreground [animation-delay:60ms]">
              {t('exploreLede')}
            </p>
            <form
              role="search"
              action="/explore"
              className="mt-10 animate-rise space-y-4 [animation-delay:120ms]"
            >
              <label className="relative block max-w-3xl">
                <span className="sr-only">{t('search')}</span>
                <Search
                  aria-hidden
                  className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground"
                />
                <input
                  name="q"
                  type="search"
                  defaultValue={q.q ?? ''}
                  placeholder={t('searchPlaceholder')}
                  className="h-14 w-full rounded-xl border border-[#333] bg-card pr-4 pl-12 text-base placeholder:text-muted-foreground focus-visible:border-primary"
                />
              </label>
              <div className="flex flex-wrap items-end gap-3">
                <label className="flex flex-col gap-1.5 text-xs text-muted-foreground">
                  {t('sdg')}
                  <select name="sdg" defaultValue={q.sdg ?? ''} className={`${field} max-w-64`}>
                    <option value="">{t('any')}</option>
                    {sdgs.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.code} {s.title}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1.5 text-xs text-muted-foreground">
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
                <label className="flex flex-col gap-1.5 text-xs text-muted-foreground">
                  {t('readiness')}
                  <select name="ready" defaultValue={ready} className={field}>
                    {Object.keys(READINESS).map((k) => (
                      <option key={k} value={k}>
                        {t(`readinessFilter.${k}`)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1.5 text-xs text-muted-foreground">
                  {te('sortBy')}
                  <select name="sort" defaultValue={q.sort ?? ''} className={field}>
                    {/* Unset means best match for a search, newest otherwise. */}
                    <option value="">{te(q.q ? 'sort.relevance' : 'sort.recent')}</option>
                    {(q.q
                      ? (['recent', 'readiness', 'active'] as const)
                      : (['readiness', 'active'] as const)
                    ).map((k) => (
                      <option key={k} value={k}>
                        {te(`sort.${k}`)}
                      </option>
                    ))}
                  </select>
                </label>
                <Button type="submit" size="lg">
                  {t('apply')}
                </Button>
                {Object.keys(raw).some((k) => k !== 'page') && (
                  <Link
                    href="/explore"
                    className="h-10 px-2 text-sm leading-10 text-muted-foreground hover:text-foreground"
                  >
                    {t('clear')}
                  </Link>
                )}
              </div>
            </form>
          </div>
          <PipeMosaic
            seed={3}
            mood="thinking"
            cols={8}
            rows={6}
            className="hidden w-full animate-rise [animation-delay:120ms] lg:block"
          />
        </div>
      </header>
      <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {t('results', { count: res.total })}
        </p>
        {res.items.length === 0 ? (
          <EmptyState
            className="mt-6"
            seed={3}
            mood="concerned"
            title={t('emptyTitle')}
            body={t('emptyBody')}
          />
        ) : (
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {res.items.map((p, i) => (
              <Reveal as="li" key={p.slug} delay={(i % 3) * 0.05}>
                <ProjectCard p={p} contributors={people[p.slug]} pulse={pulse(p)} />
              </Reveal>
            ))}
          </ul>
        )}
        {pages > 1 && (
          <nav aria-label={t('pagination')} className="mt-10 flex items-center justify-center gap-2 text-sm">
            {res.page > 1 && (
              <Link href={pageHref(res.page - 1)} className={buttonVariants({ variant: 'outline' })}>
                {t('prev')}
              </Link>
            )}
            <span className="px-3 text-muted-foreground">{t('pageOf', { page: res.page, pages })}</span>
            {res.page < pages && (
              <Link href={pageHref(res.page + 1)} className={buttonVariants({ variant: 'outline' })}>
                {t('next')}
              </Link>
            )}
          </nav>
        )}
      </div>
    </main>
  );
}
