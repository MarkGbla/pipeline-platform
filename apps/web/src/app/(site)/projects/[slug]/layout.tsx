import { ArrowRight, ArrowUpRight, BadgeCheck, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { AvatarStack } from '@/components/avatar-stack';
import { NavLinks } from '@/components/nav-links';
import { ShareLink } from '@/components/share-link';
import { SdgTile } from '@/components/sdg-tile';
import { buttonVariants } from '@/components/ui/button';
import { getContainer } from '@/server/container';
import { loadProject, loadShowcase } from './_data';

/** Header and section tabs shared by a project's Overview and Showcase. */
export default async function ProjectLayout({
  params,
  children,
}: {
  params: Promise<{ slug: string }>;
  children: React.ReactNode;
}) {
  const { slug } = await params;
  const [p, showcase, contributors, owner] = await Promise.all([
    loadProject(slug),
    loadShowcase(slug),
    // A missing or unpublished project must still 404 through loadProject, not fail here first.
    getContainer()
      .services.activity.publicContributors(slug)
      .catch(() => ({ people: [], others: 0 })),
    getContainer()
      .services.owners.ofProject(slug)
      .catch(() => null),
  ]);
  const t = await getTranslations('Public');
  const links = Object.entries((p.links ?? {}) as Record<string, string>).filter(([, v]) =>
    /^https?:\/\//.test(v),
  );
  const hasShowcase = !!showcase && (showcase.media.length > 0 || !!showcase.demoVideoUrl);
  return (
    <main>
      <header className={`relative overflow-hidden ${hasShowcase ? '' : 'border-b border-border'}`}>
        <div className="relative mx-auto max-w-7xl px-5 py-10 sm:px-8 sm:py-14">
          <nav aria-label={t('breadcrumb')} className="text-sm text-muted-foreground">
            <Link href="/explore" className="hover:text-foreground">
              {t('exploreTitle')}
            </Link>
            <ChevronRight aria-hidden className="mx-1.5 inline size-3.5" />
            <span aria-current="page" className="text-foreground">
              {p.name}
            </span>
          </nav>
          <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_auto] lg:items-end">
            <div className="min-w-0 animate-rise">
              <p className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">
                <BadgeCheck aria-hidden className="size-3.5" />
                {t('acceptedLabel')}
              </p>
              <h1 className="mt-4 text-4xl font-medium tracking-[-0.03em] sm:text-6xl">{p.name}</h1>
              {p.summary && <p className="mt-4 max-w-[60ch] text-lg text-muted-foreground">{p.summary}</p>}
              <p className="mt-4 flex flex-wrap gap-x-2 text-sm text-muted-foreground">
                {[
                  owner &&
                    t.rich('by', {
                      org: owner.kind === 'org' ? owner.name : (owner.name ?? `@${owner.handle}`),
                      link: (chunks) => (
                        <Link
                          href={
                            owner.kind === 'org' ? `/orgs/${owner.slug}` : `/contributors/${owner.handle}`
                          }
                          className="text-foreground underline-offset-4 hover:text-primary hover:underline"
                        >
                          {chunks}
                        </Link>
                      ),
                    }),
                  p.category && t(`categories.${p.category}`),
                  p.license,
                ]
                  .filter(Boolean)
                  .map((x, i) => (
                    <span key={i}>
                      {i > 0 && (
                        <span aria-hidden className="mr-2">
                          ·
                        </span>
                      )}
                      {x}
                    </span>
                  ))}
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-2">
                <Link href={`/tasks?project=${p.slug}`} className={buttonVariants({ size: 'lg' })}>
                  {t('contribute')}
                  <ArrowRight aria-hidden />
                </Link>
                {links.map(([k, v]) => (
                  <a
                    key={k}
                    href={v}
                    rel="noopener noreferrer nofollow"
                    target="_blank"
                    className={buttonVariants({ size: 'lg', variant: 'outline' })}
                  >
                    {t(`links.${k}`)}
                    <ArrowUpRight aria-hidden />
                  </a>
                ))}
                <ShareLink path={`/projects/${p.slug}`} title={p.name} />
              </div>
              <div className="mt-6">
                <AvatarStack people={contributors.people} others={contributors.others} />
              </div>
            </div>
            <div className="flex animate-rise flex-wrap items-end gap-8 [animation-delay:120ms]">
              {p.sdgs.length > 0 && (
                <ul aria-label={t('sdgs')} className="flex flex-wrap gap-2">
                  {p.sdgs.map((s) => (
                    <li key={s.id}>
                      <SdgTile id={s.id} title={s.title} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </header>
      {hasShowcase && (
        <div className="border-b border-border">
          <nav aria-label={t('tabsLabel')} className="mx-auto max-w-7xl px-5 sm:px-8">
            <NavLinks
              offset={-1}
              items={[
                { href: `/projects/${slug}`, label: t('overview'), exact: true },
                {
                  href: `/projects/${slug}/showcase`,
                  label: showcase.media.length
                    ? `${t('showcaseTab')} · ${showcase.media.length}`
                    : t('showcaseTab'),
                },
              ]}
            />
          </nav>
        </div>
      )}
      {children}
    </main>
  );
}
