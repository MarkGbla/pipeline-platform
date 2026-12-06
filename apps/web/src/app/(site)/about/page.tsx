import { ArrowRight, ArrowUpRight } from 'lucide-react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { Reveal } from '@/components/motion';
import { PageHeader } from '@/components/page-header';
import { Partners } from '@/components/partners';
import { REPO } from '@/components/site-footer';
import { staticMeta } from '@/lib/seo';

export const generateMetadata = () => staticMeta('about', '/about');

const shell = 'mx-auto max-w-7xl px-5 sm:px-8';
const ROLES = ['owners', 'contributors', 'funders'] as const;
const DOCS = [
  ['source', ''],
  ['governance', '/blob/main/GOVERNANCE.md'],
  ['contributing', '/blob/main/CONTRIBUTING.md'],
  ['conduct', '/blob/main/CODE_OF_CONDUCT.md'],
  ['security', '/blob/main/SECURITY.md'],
] as const;

export default async function AboutPage() {
  const t = await getTranslations('AboutPage');
  const row = `${shell} grid gap-8 py-16 sm:py-24 lg:grid-cols-[1fr_2fr] lg:gap-16`;
  return (
    <main>
      <PageHeader title={t('title')} lede={t('lede')} pip={{ seed: 12, mood: 'happy' }} />

      <section aria-labelledby="why-h" className={row}>
        <h2 id="why-h" className="text-3xl font-medium sm:text-4xl">
          {t('whyTitle')}
        </h2>
        <div className="max-w-[62ch] space-y-5 text-lg">
          {(t.raw('why') as string[]).map((para) => (
            <p key={para.slice(0, 24)}>{para}</p>
          ))}
        </div>
      </section>

      <section aria-labelledby="roles-h" className="border-y border-border bg-surface">
        <div className={row}>
          <div>
            <h2 id="roles-h" className="text-3xl font-medium sm:text-4xl">
              {t('rolesTitle')}
            </h2>
            <Link
              href="/tour"
              className="group mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-primary"
            >
              {t('tourCta')}
              <ArrowRight aria-hidden className="size-4 transition-transform group-hover:translate-x-1" />
            </Link>
          </div>
          <ul className="divide-y divide-border border-y border-border">
            {ROLES.map((k, i) => (
              <Reveal
                as="li"
                key={k}
                delay={i * 0.05}
                className="grid gap-1 py-6 sm:grid-cols-[12rem_1fr] sm:gap-6"
              >
                <h3 className="font-medium">{t(`roles.${k}.t`)}</h3>
                <p className="text-muted-foreground">{t(`roles.${k}.b`)}</p>
              </Reveal>
            ))}
          </ul>
        </div>
      </section>

      <section aria-labelledby="team-h" className={row}>
        <h2 id="team-h" className="text-3xl font-medium sm:text-4xl">
          {t('teamTitle')}
        </h2>
        <div className="space-y-8">
          <p className="max-w-[62ch] text-lg">{t('team')}</p>
          <Partners label={t('partners')} size={64} />
        </div>
      </section>

      <section aria-labelledby="open-h" className="border-t border-border">
        <div className={row}>
          <h2 id="open-h" className="text-3xl font-medium sm:text-4xl">
            {t('openTitle')}
          </h2>
          <div className="space-y-6">
            <p className="max-w-[62ch] text-lg">{t('open')}</p>
            <ul className="flex flex-wrap gap-2">
              {DOCS.map(([k, path]) => (
                <li key={k}>
                  <a
                    href={`${REPO}${path}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#3a3a3a] px-4 text-sm hover:border-[#555] hover:bg-accent"
                  >
                    {t(`links.${k}`)}
                    <ArrowUpRight aria-hidden className="size-3.5 text-muted-foreground" />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section aria-labelledby="limits-h" className={`${shell} pb-8`}>
        <div className="grid gap-6 rounded-3xl border border-border bg-card p-8 sm:p-12 lg:grid-cols-[1fr_2fr] lg:gap-16">
          <h2 id="limits-h" className="text-2xl font-medium sm:text-3xl">
            {t('limitsTitle')}
          </h2>
          <div>
            <p className="max-w-[62ch] text-muted-foreground">{t('limits')}</p>
            <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm font-medium">
              <Link href="/compliance" className="text-primary hover:underline">
                {t('limitsLink')}
              </Link>
              <Link href="/digital-public-goods" className="text-primary hover:underline">
                {t('dpgLink')}
              </Link>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
