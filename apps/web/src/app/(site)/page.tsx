import { CURRENT_STANDARD } from '@pipeline/dpg-standard';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { Reveal } from '@/components/motion';
import { Partners } from '@/components/partners';
import { ProjectCard } from '@/components/project-card';
import { buttonVariants } from '@/components/ui/button';
import { getContainer } from '@/server/container';
import { contributorsBySlug } from '@/server/contributors';
import { Backdrop } from './_landing/backdrop';
import { HeroAssessment, type HeroRow } from './_landing/hero-assessment';
import { SmoothScroll } from './_landing/smooth-scroll';
import { PipelineStages } from './_landing/pipeline-stages';
import { PipeMosaic } from '@/components/brand/pipe-mosaic';
import { Pip } from '@/components/brand/pip';
import { JsonLd } from '@/components/json-ld';
import { siteUrl, staticMeta } from '@/lib/seo';
import type { Metadata } from 'next';

export async function generateMetadata(): Promise<Metadata> {
  const m = await staticMeta('home', '/');
  return { ...m, title: { absolute: String(m.title) } };
}

// Reads the database on every request (CDN caching is on the public API); never prerendered at build time.
export const dynamic = 'force-dynamic';

const TOP = ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;
// The hero's example outcome: illustrative, and labelled "Example" on the page.
const EXAMPLE: Record<(typeof TOP)[number], HeroRow['status']> = {
  '1': 'MET',
  '2': 'MET',
  '3': 'MET',
  '4': 'MET',
  '5': 'PARTIAL',
  '6': 'MET',
  '7': 'HUMAN',
  '8': 'MET',
  '9': 'MET',
};
const STANDARD_URL = 'https://github.com/DPGAlliance/DPG-Standard/blob/main/standard.md';
const shell = 'mx-auto max-w-7xl px-5 sm:px-8';

export default async function Home() {
  const t = await getTranslations('Home');
  const latest = await getContainer().services.publicDiscovery.list({});
  const people = await contributorsBySlug(latest.items.slice(0, 6).map((p) => p.slug));
  const name = (id: string) => CURRENT_STANDARD.indicators.find((i) => i.id === id)?.name ?? id;
  const rows = TOP.map((id) => ({ id, name: name(id), status: EXAMPLE[id] }));

  const base = siteUrl().origin;
  return (
    <main>
      <JsonLd
        data={{
          '@type': 'WebSite',
          name: 'Pipeline',
          url: `${base}/`,
          publisher: { '@type': 'Organization', name: 'Christex Foundation' },
          potentialAction: {
            '@type': 'SearchAction',
            target: `${base}/explore?q={search_term_string}`,
            'query-input': 'required name=search_term_string',
          },
        }}
      />
      <SmoothScroll />
      {/* Hero: the offer on the left, the mechanism at work on the right. */}
      <section className="relative overflow-hidden border-b border-border">
        <Backdrop
          glow
          mask="radial-gradient(ellipse 90% 85% at 55% 40%, #000 35%, transparent 100%)"
          pulses={[
            { at: 2, dur: 11, delay: 0.8 },
            { at: 5, dur: 13, delay: 4.5 },
            { at: 8, dur: 10, delay: 7 },
            { at: 14, dur: 12, delay: 2.5, axis: 'y' },
            { at: 19, dur: 14, delay: 9, axis: 'y' },
          ]}
        />
        <div
          className={`${shell} relative grid items-center gap-14 py-16 sm:py-20 lg:grid-cols-[1.1fr_1fr] lg:gap-20 lg:py-28`}
        >
          <div className="animate-rise min-w-0">
            <h1 className="text-[2.75rem] leading-[1.02] font-medium tracking-[-0.035em] sm:text-6xl lg:text-[4rem]">
              {t.rich('headline', { em: (c) => <span className="text-primary">{c}</span> })}
            </h1>
            <p className="mt-6 max-w-[52ch] text-lg text-muted-foreground sm:text-xl">{t('lede')}</p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link
                href="/workspace/projects/new"
                prefetch={false}
                className={buttonVariants({ size: 'xl' })}
              >
                {t('register')}
                <ArrowRight aria-hidden className="transition-transform group-hover/button:translate-x-0.5" />
              </Link>
              <Link href="/explore" className={buttonVariants({ size: 'xl', variant: 'outline' })}>
                {t('explore')}
              </Link>
            </div>
            <p className="mt-8 text-sm text-muted-foreground">{t('trust')}</p>
            <div className="mt-6">
              <Partners label={t('partners')} size={44} />
            </div>
          </div>
          <div className="animate-rise min-w-0 [animation-delay:120ms]">
            <HeroAssessment
              rows={rows}
              labels={{
                example: t('hero.example'),
                project: t('hero.project'),
                checking: t('hero.checking'),
                done: t('hero.done'),
                replay: t('hero.replay'),
                met: t('hero.met'),
                footnote: t('hero.footnote'),
                status: { MET: t('hero.MET'), PARTIAL: t('hero.PARTIAL'), HUMAN: t('hero.HUMAN') },
              }}
            />
          </div>
        </div>
      </section>

      {/* How it works: five stages joined by a line the reader fills by scrolling. */}
      <section data-snap aria-labelledby="how-h" className={`${shell} py-24 sm:py-32`}>
        <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,2fr)_minmax(0,1.2fr)]">
          <div className="max-w-2xl">
            <h2 id="how-h" className="text-3xl font-medium sm:text-5xl">
              {t('howTitle')}
            </h2>
            <p className="mt-4 text-lg text-muted-foreground">{t('howLede')}</p>
          </div>
          <PipeMosaic seed={11} mood="happy" cols={10} rows={5} className="hidden w-full lg:block" />
        </div>
        <div className="mt-16">
          <PipelineStages
            stages={(['register', 'review', 'assess', 'improve', 'apply'] as const).map((k) => ({
              title: t(`stages.${k}.title`),
              body: t(`stages.${k}.body`),
            }))}
          />
        </div>
      </section>

      {/* The standard, explained in plain words. */}
      <section
        data-snap
        aria-labelledby="std-h"
        className="relative overflow-hidden border-y border-border bg-surface"
      >
        <Backdrop
          mask="radial-gradient(ellipse 45% 55% at 0% 0%, #000 0%, transparent 100%)"
          pulses={[{ at: 3, dur: 12, delay: 3 }]}
        />
        <div className={`${shell} relative grid gap-14 py-24 sm:py-32 lg:grid-cols-[1fr_1.3fr]`}>
          <div className="lg:sticky lg:top-28 lg:self-start">
            <h2 id="std-h" className="text-3xl font-medium sm:text-5xl">
              {t('standardTitle')}
            </h2>
            <p className="mt-5 text-lg text-muted-foreground">{t('standardBody')}</p>
            <a
              href={STANDARD_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-6 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
            >
              {t('standardLink')}
              <ArrowUpRight aria-hidden className="size-4" />
            </a>
          </div>
          <ol className="divide-y divide-border border-y border-border">
            {TOP.map((id, i) => (
              <Reveal
                as="li"
                key={id}
                delay={Math.min(i, 4) * 0.04}
                className="grid grid-cols-[2.5rem_1fr] gap-x-4 py-5"
              >
                <span className="text-2xl font-medium text-muted-foreground" data-num>
                  {id}
                </span>
                <div>
                  <h3 className="font-medium">{name(id)}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{t(`indicators.${id}`)}</p>
                </div>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      {/* Contributors and funders. */}
      <section data-snap aria-labelledby="roles-h" className={`${shell} py-24 sm:py-32`}>
        <div>
          <h2 id="roles-h" className="max-w-3xl text-3xl font-medium sm:text-5xl">
            {t('rolesTitle')}
          </h2>
        </div>
        <div className="mt-14 grid gap-px overflow-hidden rounded-2xl border border-border bg-border md:grid-cols-2">
          {(
            [
              ['contributors', '/tasks', 'violet'],
              ['funders', '/explore?ready=50', 'lime'],
            ] as const
          ).map(([k, href, tone]) => (
            <div key={k} className="flex flex-col bg-background p-8 sm:p-10">
              <h3 className="flex items-center gap-3 text-2xl font-medium tracking-tight sm:text-3xl">
                <span
                  aria-hidden
                  className={`size-2.5 rounded-full ${tone === 'violet' ? 'bg-violet' : 'bg-primary'}`}
                />
                {t(`${k}.title`)}
              </h3>
              <p className="mt-4 max-w-[48ch] text-muted-foreground">{t(`${k}.body`)}</p>
              <Link
                href={href}
                className="group mt-8 inline-flex items-center gap-1.5 self-start text-sm font-medium hover:text-primary"
              >
                {t(`${k}.cta`)}
                <ArrowRight aria-hidden className="size-4 transition-transform group-hover:translate-x-1" />
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* Product preview: the real dashboard, leading to the full tour. */}
      <section data-snap aria-labelledby="tour-h" className={`${shell} pb-24 sm:pb-32`}>
        <div className="grid items-end gap-6 sm:grid-cols-[1fr_auto]">
          <div>
            <h2 id="tour-h" className="text-3xl font-medium sm:text-4xl">
              {t('tourTitle')}
            </h2>
            <p className="mt-3 max-w-[55ch] text-muted-foreground">{t('tourBody')}</p>
          </div>
          <Link href="/tour" className={buttonVariants({ variant: 'outline', size: 'lg' })}>
            {t('tourCta')}
            <ArrowRight aria-hidden />
          </Link>
        </div>
        <Reveal className="mt-10">
          <Link
            href="/tour"
            aria-label={t('tourCta')}
            className="group block overflow-hidden rounded-2xl border border-border bg-card transition-colors hover:border-[#3a3a3a]"
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- static screenshot below the fold */}
            <img
              src="/tour/preview.webp"
              width={1200}
              height={750}
              alt=""
              loading="lazy"
              decoding="async"
              className="h-auto w-full transition-transform duration-700 ease-(--ease-out-expo) group-hover:scale-[1.01]"
            />
          </Link>
        </Reveal>
      </section>

      {latest.items.length > 0 && (
        <section data-snap aria-labelledby="latest-h" className={`${shell} pb-24 sm:pb-32`}>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 id="latest-h" className="text-3xl font-medium sm:text-4xl">
              {t('latest')}
            </h2>
            <Link href="/explore" className="text-sm font-medium text-muted-foreground hover:text-foreground">
              {t('seeAll')}
            </Link>
          </div>
          <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {latest.items.slice(0, 6).map((p, i) => (
              <Reveal as="li" key={p.slug} delay={(i % 3) * 0.06}>
                <ProjectCard p={p} contributors={people[p.slug]} />
              </Reveal>
            ))}
          </ul>
        </section>
      )}

      {/* What Pipeline won't do: the limits, stated as plainly as the features. */}
      <section data-snap aria-labelledby="limits-h" className="border-y border-border">
        <div className={`${shell} grid gap-12 py-24 sm:py-32 lg:grid-cols-[1fr_2fr]`}>
          <div>
            <h2 id="limits-h" className="text-3xl font-medium sm:text-5xl">
              {t('limitsTitle')}
            </h2>
          </div>
          <div className="grid gap-10 sm:grid-cols-3">
            {(['certify', 'money', 'submit'] as const).map((k) => (
              <div key={k}>
                <h3 className="font-medium">{t(`limits.${k}.title`)}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{t(`limits.${k}.body`)}</p>
              </div>
            ))}
            <div className="sm:col-span-3">
              <p className="text-sm text-muted-foreground">
                {t.rich('openSource', {
                  link: (c) => (
                    <Link href="/compliance" className="text-foreground underline hover:text-primary">
                      {c}
                    </Link>
                  ),
                })}
              </p>
            </div>
          </div>
        </div>
      </section>

      <section
        aria-labelledby="faq-h"
        className={`${shell} grid gap-12 py-24 sm:py-32 lg:grid-cols-[1fr_2fr]`}
      >
        <div className="space-y-10">
          <h2 id="faq-h" className="text-3xl font-medium sm:text-5xl">
            {t('faqTitle')}
          </h2>
          <PipeMosaic
            seed={21}
            mood="thinking"
            cols={7}
            rows={6}
            className="hidden w-full max-w-xs lg:block"
          />
        </div>
        <div className="divide-y divide-border border-y border-border">
          {(['what', 'who', 'certify', 'contribute', 'registry', 'openSource'] as const).map((k) => (
            <details key={k} className="faq group py-1">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-5 text-lg font-medium [&::-webkit-details-marker]:hidden">
                {t(`faq.${k}.q`)}
                <span
                  aria-hidden
                  className="relative size-4 shrink-0 before:absolute before:top-1/2 before:left-0 before:h-px before:w-4 before:bg-current after:absolute after:top-0 after:left-1/2 after:h-4 after:w-px after:bg-current after:transition-transform after:duration-300 group-open:after:scale-y-0"
                />
              </summary>
              <p className="max-w-[65ch] pb-6 text-muted-foreground">{t(`faq.${k}.a`)}</p>
            </details>
          ))}
        </div>
      </section>

      {/* Close: quiet on purpose. A dark card like the rest of the page; lime only on the one action. */}
      <section data-snap aria-labelledby="close-h" className={shell}>
        <div className="relative overflow-hidden rounded-3xl border border-border bg-card px-8 py-14 sm:px-14 sm:py-16">
          {/* The hero's backdrop again (grid, lime glow, pulses running along the lines), so the page ends where it began. */}
          <Backdrop
            glow
            mask="radial-gradient(ellipse 90% 100% at 60% 40%, #000 30%, transparent 100%)"
            pulses={[
              { at: 1, dur: 11, delay: 0.8 },
              { at: 3, dur: 13, delay: 4.5 },
              { at: 5, dur: 10, delay: 7 },
              { at: 11, dur: 12, delay: 2.5, axis: 'y' },
              { at: 16, dur: 14, delay: 9, axis: 'y' },
            ]}
          />
          {/* Pip signs off, aligned to the content edges; its eyes follow the pointer. */}
          <Pip
            mood="idle"
            className="absolute right-8 bottom-8 size-16 sm:top-14 sm:right-14 sm:bottom-auto sm:size-24"
          />
          <div className="relative grid gap-10 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
            <div>
              <h2
                id="close-h"
                className="max-w-[16ch] text-4xl leading-[1.05] font-medium tracking-[-0.03em] text-balance sm:text-5xl"
              >
                {t('closeTitle')}
              </h2>
              <p className="mt-5 max-w-[46ch] text-lg text-muted-foreground">{t('closeBody')}</p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/workspace/projects/new"
                prefetch={false}
                className={`${buttonVariants({ size: 'xl' })} group`}
              >
                {t('register')}
                <ArrowRight aria-hidden className="size-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
              <Link href="/explore" className={buttonVariants({ variant: 'outline', size: 'xl' })}>
                {t('explore')}
              </Link>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
