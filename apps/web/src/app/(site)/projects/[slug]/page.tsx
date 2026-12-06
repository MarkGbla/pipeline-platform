import { CURRENT_STANDARD } from '@pipeline/dpg-standard';
import { ArrowRight } from 'lucide-react';
import type { Metadata } from 'next';
import { getTranslations as metaT } from 'next-intl/server';
import { pageMeta, siteUrl } from '@/lib/seo';
import Link from 'next/link';
import { getFormatter, getTranslations } from 'next-intl/server';
import { ActivityFeed } from '@/components/activity-feed';
import { Discussion } from '@/components/discussion/discussion';
import { ProjectUpdates } from '@/components/updates/project-updates';
import { JsonLd } from '@/components/json-ld';
import { FundingInterest } from '@/components/funding-interest';
import { currentActor } from '@/server/actor';
import { Readiness } from '@/components/readiness';
import { PipeMosaic } from '@/components/brand/pipe-mosaic';
import { Report } from '@/components/report';
import { Reveal } from '@/components/motion';
import { SdgTile } from '@/components/sdg-tile';
import { StatusBadge } from '@/components/status';
import { getContainer } from '@/server/container';
import { loadProject, loadShowcase } from './_data';
import { GitHubActivitySection } from './_github';

// Reads the database on every request (CDN caching is on the public API); never prerendered at build time.
export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const p = await loadProject((await params).slug);
  const t = await metaT('Meta.project');
  return pageMeta(`/projects/${p.slug}`, p.name, p.summary || t('fallback', { name: p.name }));
}

export default async function ProjectProfile({ params }: { params: Promise<{ slug: string }> }) {
  const p = await loadProject((await params).slug);
  const t = await getTranslations('Public');
  const format = await getFormatter();
  const tm = await getTranslations('Milestones');
  const publicMilestones = await getContainer().services.milestones.publicMilestones(p.slug);
  const recognition = await getContainer().services.externalApplication.recognition(p.slug);
  const actor = await currentActor();
  const showcase = await loadShowcase(p.slug);
  const repo = await getContainer().services.publicDiscovery.github(p.slug);
  const ts = await getTranslations('Showcase.public');
  const funderOrgs =
    actor.kind === 'user'
      ? (await getContainer().services.organizations.listMine(actor))
          .filter(
            (m) => m.org.type === 'FUNDER' && m.org.verificationStatus === 'VERIFIED' && m.role !== 'MEMBER',
          )
          .map((m) => ({ id: m.org.id, name: m.org.name }))
      : [];
  const name = (id: string) => CURRENT_STANDARD.indicators.find((i) => i.id === id)?.name ?? id;
  const top = p.assessment?.indicators.filter((i) => !['9a', '9b', '9c'].includes(i.indicator)) ?? [];
  const tally = (st: string[]) => top.filter((i) => st.includes(i.status)).length;
  const counts = [
    { key: 'MET', n: tally(['MET']) },
    { key: 'PARTIAL', n: tally(['PARTIAL']) },
    { key: 'NOT_MET', n: tally(['NOT_MET']) },
    { key: 'HUMAN_VERIFICATION_REQUIRED', n: tally(['HUMAN_VERIFICATION_REQUIRED']) },
  ] as const;
  const card = 'rounded-2xl border border-border bg-card p-6';
  const source = (p.links as { source?: string } | null)?.source;
  return (
    <>
      <JsonLd
        data={{
          '@type': 'SoftwareSourceCode',
          name: p.name,
          description: p.summary ?? undefined,
          url: new URL(`/projects/${p.slug}`, siteUrl()).href,
          codeRepository: repo?.url ?? (source && /^https:\/\//i.test(source) ? source : undefined),
          license: p.license ?? undefined,
          ...(p.ownerOrg && { author: { '@type': 'Organization', name: p.ownerOrg.name } }),
        }}
      />
      <div className="mx-auto grid max-w-7xl gap-8 px-5 py-10 sm:px-8 lg:grid-cols-[1fr_22rem]">
        <div className="min-w-0 space-y-8">
          {showcase && showcase.media.length > 0 && (
            <section aria-labelledby="showcase-h" className="space-y-4">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <h2 id="showcase-h" className="text-lg font-medium">
                  {ts('title')}
                </h2>
                <Link
                  href={`/projects/${p.slug}/showcase`}
                  className="group inline-flex items-center gap-1 text-sm font-medium text-primary"
                >
                  {t('seeAllImages', { n: showcase.media.length })}
                  <ArrowRight
                    aria-hidden
                    className="size-4 transition-transform group-hover:translate-x-0.5"
                  />
                </Link>
              </div>
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {showcase.media.slice(0, 4).map((m, n) => (
                  <Reveal as="li" key={m.id} delay={n * 0.05}>
                    <Link
                      href={`/projects/${p.slug}/showcase`}
                      className="group block aspect-[16/10] overflow-hidden rounded-xl border border-border bg-[#0b0b0b] hover:border-[#3a3a3a]"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element -- re-encoded and sized by our own route */}
                      <img
                        src={`/api/v1/public/media/${m.id}?size=thumb`}
                        alt={m.caption || ts('alt', { project: p.name, n: n + 1 })}
                        loading="lazy"
                        decoding="async"
                        className={`h-full w-full transition-transform duration-700 ease-(--ease-out-expo) group-hover:scale-[1.03] ${
                          m.kind === 'MOBILE' ? 'object-contain py-2' : 'object-cover object-top'
                        }`}
                      />
                    </Link>
                  </Reveal>
                ))}
              </ul>
            </section>
          )}
          <section aria-labelledby="readiness-h" className={card}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="readiness-h" className="text-lg font-medium">
                {t('readinessTitle')}
              </h2>
              {p.assessment?.assessedAt && (
                <p className="text-xs text-muted-foreground">
                  {t('assessedOn', {
                    date: format.dateTime(p.assessment.assessedAt, { dateStyle: 'medium' }),
                    version: p.assessment.standardVersion,
                  })}
                </p>
              )}
            </div>
            {p.assessment ? (
              <>
                <div className="mt-5">
                  <Readiness metCount={p.assessment.metCount} readiness={p.assessment.readiness} />
                </div>
                <ul className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-4">
                  {counts.map((c) => (
                    <li key={c.key} className="bg-card px-4 py-3">
                      <p className="text-2xl font-medium" data-num>
                        {c.n}
                      </p>
                      <StatusBadge status={c.key} />
                    </li>
                  ))}
                </ul>
                <ol className="mt-6 divide-y divide-border">
                  {top.map((i) => (
                    <li key={i.indicator} className="flex items-center justify-between gap-4 py-3">
                      <span className="flex min-w-0 gap-3 text-sm">
                        <span className="w-4 shrink-0 text-right text-muted-foreground" data-num>
                          {i.indicator}
                        </span>
                        <span className="min-w-0">{name(i.indicator)}</span>
                      </span>
                      <StatusBadge status={i.status} />
                    </li>
                  ))}
                </ol>
              </>
            ) : (
              <p className="mt-3 text-sm text-muted-foreground">{t('notAssessed')}</p>
            )}
          </section>

          {/* GitHub is the lead progress signal (PRD v2 FR 15): right after readiness, above other updates. */}
          {repo && (
            <Reveal className={card}>
              <GitHubActivitySection repo={repo} />
            </Reveal>
          )}

          {/* The team's own updates rank below GitHub activity (PRD v2). Renders nothing while there are none. */}
          <ProjectUpdates slug={p.slug} className={card} />

          {(p.problem || p.intendedUsers) && (
            <Reveal as="section" className={card}>
              <h2 className="text-lg font-medium">{t('aboutProject')}</h2>
              <div className="mt-4 grid gap-6 sm:grid-cols-2">
                {p.problem && (
                  <div>
                    <h3 className="text-sm font-medium text-muted-foreground">{t('problem')}</h3>
                    <p className="mt-1.5 whitespace-pre-wrap">{p.problem}</p>
                  </div>
                )}
                {p.intendedUsers && (
                  <div>
                    <h3 className="text-sm font-medium text-muted-foreground">{t('intendedUsers')}</h3>
                    <p className="mt-1.5 whitespace-pre-wrap">{p.intendedUsers}</p>
                  </div>
                )}
              </div>
            </Reveal>
          )}

          <Reveal className={card}>
            <ActivityFeed feed={await getContainer().services.activity.publicFeed(p.slug)} />
          </Reveal>

          <Reveal className={card}>
            <Discussion slug={p.slug} />
          </Reveal>
        </div>

        <aside className="space-y-6 lg:sticky lg:top-24 lg:self-start">
          {recognition && (
            <p role="status" className="rounded-2xl border border-primary/30 bg-primary/10 p-5 text-sm">
              {t('recognized')}{' '}
              <a
                href={recognition.url}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-primary underline"
              >
                {t('registryEntry')}
              </a>
            </p>
          )}
          {/* Official DPG Registry status is a separate field, shown only once verified (P3.8). */}
          {p.dpgRegistryStatus && (
            <section aria-labelledby="registry-h" className={card}>
              <h2 id="registry-h" className="font-medium">
                {t('registryTitle')}
              </h2>
              <p className="mt-1 text-sm">{String(p.dpgRegistryStatus)}</p>
            </section>
          )}
          <section aria-labelledby="glance-h" className={card}>
            <h2 id="glance-h" className="font-medium">
              {t('atAGlance')}
            </h2>
            <dl className="mt-4 space-y-3 text-sm">
              {(
                [
                  [t('owner'), p.ownerOrg?.name],
                  [t('category'), p.category && t(`categories.${p.category}`)],
                  [t('license'), p.license],
                ] as const
              )
                .filter(([, v]) => v)
                .map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-4">
                    <dt className="text-muted-foreground">{k}</dt>
                    <dd className="text-right">{v}</dd>
                  </div>
                ))}
            </dl>
            {p.sdgs.length > 0 && (
              <ul className="mt-5 space-y-1.5 border-t border-border pt-4 text-sm">
                {p.sdgs.map((s) => (
                  <li key={s.id} className="flex gap-2">
                    <SdgTile id={s.id} title={s.title} size="sm" />
                    <span className="text-muted-foreground">{s.title}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
          {publicMilestones.length > 0 && (
            <section aria-labelledby="ms-h" className={card}>
              <h2 id="ms-h" className="font-medium">
                {t('fundedMilestones')}
              </h2>
              <ol className="mt-4 space-y-3">
                {publicMilestones.map((m) => (
                  <li key={m.id} className="flex items-start justify-between gap-3 text-sm">
                    <span>{m.title}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">{tm(`state.${m.state}`)}</span>
                  </li>
                ))}
              </ol>
              <p className="mt-4 text-xs text-muted-foreground">{t('fundedNote')}</p>
            </section>
          )}
          <section
            aria-labelledby="help-h"
            className="rounded-2xl border border-violet/30 bg-violet/[0.07] p-6"
          >
            <h2 id="help-h" className="font-medium">
              {t('helpTitle')}
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">{t('helpBody')}</p>
            <Link
              href={`/tasks?project=${p.slug}`}
              className="group mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-violet"
            >
              {t('helpCta')}
              <ArrowRight aria-hidden className="size-4 transition-transform group-hover:translate-x-1" />
            </Link>
          </section>
          <div className="flex flex-wrap gap-3 px-1 text-sm">
            {funderOrgs.length > 0 && <FundingInterest slug={p.slug} orgs={funderOrgs} />}
            <Report targetType="PROJECT" targetId={p.slug} />
            <PipeMosaic seed={52} cols={7} rows={5} className="hidden w-full max-w-xs pt-4 lg:block" />
          </div>
        </aside>
      </div>
    </>
  );
}
