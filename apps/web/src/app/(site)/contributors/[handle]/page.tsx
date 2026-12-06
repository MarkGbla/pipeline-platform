import { ANONYMOUS, DomainError } from '@pipeline/domain';
import type { Metadata } from 'next';
import { getTranslations as metaT } from 'next-intl/server';
import { pageMeta } from '@/lib/seo';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getFormatter, getTranslations } from 'next-intl/server';
import { getContainer } from '@/server/container';
import { contributorsBySlug } from '@/server/contributors';
import { EmptyState } from '@/components/empty-state';
import { OwnerHeader } from '@/components/owner-header';
import { ProjectCard } from '@/components/project-card';
import { Report } from '@/components/report';
import { ShareLink } from '@/components/share-link';

export const dynamic = 'force-dynamic';

async function load(handle: string) {
  try {
    const s = getContainer().services;
    const [p, projects] = await Promise.all([
      s.contributors.publicPortfolio(handle),
      s.owners.personProjects(handle),
    ]);
    return { p, projects };
  } catch (e) {
    if (e instanceof DomainError && e.kind === 'NOT_FOUND') notFound();
    throw e;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ handle: string }>;
}): Promise<Metadata> {
  const { p } = await load((await params).handle);
  const t = await metaT('Meta.contributor');
  const name = p.name ?? `@${p.handle}`;
  return pageMeta(`/contributors/${p.handle}`, name, p.headline || t('fallback', { name }));
}

export default async function ContributorPage({ params }: { params: Promise<{ handle: string }> }) {
  const { p, projects } = await load((await params).handle);
  const [people, sdgs] = await Promise.all([
    contributorsBySlug(projects.items.map((x) => x.slug)),
    p.sdgInterests.length ? getContainer().services.sdgs.list(ANONYMOUS) : [],
  ]);
  const goal = new Map(sdgs.map((g) => [g.id, g.title]));
  const t = await getTranslations('Contributor');
  const format = await getFormatter();
  const name = p.name ?? `@${p.handle}`;
  const tags = [...p.skills, ...p.interests];
  return (
    <main id="main">
      <OwnerHeader
        eyebrow={t('eyebrow')}
        name={name}
        sub={p.name ? `@${p.handle}` : undefined}
        about={p.headline}
        person
        avatar={p.avatar}
        seed={33}
        stats={[
          ...(projects.shown ? [{ label: t('statProjects'), value: projects.total }] : []),
          { label: t('statContributions'), value: p.contributions.length },
        ]}
        actions={
          <>
            <ShareLink path={`/contributors/${p.handle}`} title={name} label={t('share')} />
            {p.portfolioLinks.map((l) => (
              <a
                key={l.url}
                href={l.url}
                rel="noreferrer nofollow"
                target="_blank"
                className="inline-flex h-10 items-center rounded-lg px-3 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
              >
                {l.label}
              </a>
            ))}
          </>
        }
      />
      <div className="mx-auto max-w-7xl space-y-16 px-5 py-14 sm:px-8">
        {p.about && (
          <section aria-labelledby="bio-h" className="space-y-3">
            <h2 id="bio-h" className="text-sm text-muted-foreground">
              {t('bio')}
            </h2>
            <p className="max-w-[68ch] text-lg leading-relaxed whitespace-pre-line text-pretty">{p.about}</p>
          </section>
        )}
        {(tags.length > 0 || p.sdgInterests.length > 0) && (
          <section aria-labelledby="about-h" className="space-y-3">
            <h2 id="about-h" className="text-sm text-muted-foreground">
              {t('about')}
            </h2>
            <ul className="flex flex-wrap gap-2">
              {tags.map((x) => (
                <li key={x} className="rounded-full border border-border px-3 py-1 text-sm">
                  {x}
                </li>
              ))}
              {p.sdgInterests.map((n) => (
                <li
                  key={`sdg-${n}`}
                  className="rounded-full border border-violet/40 px-3 py-1 text-sm text-violet"
                >
                  <span className="tabular-nums">{n}</span> {goal.get(n) ?? t('sdg', { n })}
                </li>
              ))}
            </ul>
          </section>
        )}
        {projects.shown && (
          <section aria-labelledby="projects-h" className="space-y-6">
            <h2 id="projects-h" className="text-2xl font-medium tracking-[-0.02em]">
              {t('projects')}
            </h2>
            {projects.items.length === 0 ? (
              <EmptyState size="sm" seed={34} title={t('noProjects')} />
            ) : (
              <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {projects.items.map((x) => (
                  <li key={x.slug}>
                    <ProjectCard p={x} contributors={people[x.slug]} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
        <section aria-labelledby="work-h" className="space-y-4">
          <div className="space-y-1">
            <h2 id="work-h" className="text-2xl font-medium tracking-[-0.02em]">
              {t('verified')}
            </h2>
            <p className="text-sm text-muted-foreground">{t('verifiedHelp')}</p>
          </div>
          {p.contributions.length === 0 ? (
            <EmptyState size="sm" seed={19} title={t('none')} />
          ) : (
            <ul className="divide-y divide-border rounded-2xl border border-border text-sm">
              {p.contributions.map((c) => (
                <li key={c.id} className="flex flex-wrap items-baseline justify-between gap-2 px-5 py-4">
                  <span>
                    <span className="font-medium">{c.title}</span>
                    <span className="text-muted-foreground"> · </span>
                    <Link href={`/projects/${c.project.slug}`} className="text-primary hover:underline">
                      {c.project.name}
                    </Link>
                  </span>
                  <span className="text-muted-foreground tabular-nums">
                    {t(`types.${c.type}`)} · {format.dateTime(c.verifiedAt, { dateStyle: 'medium' })}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
        <Report targetType="CONTRIBUTOR" targetId={p.handle} />
      </div>
    </main>
  );
}
