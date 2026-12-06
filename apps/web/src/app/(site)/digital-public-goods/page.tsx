import { CURRENT_STANDARD } from '@pipeline/dpg-standard';
import { ArrowRight } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { Reveal } from '@/components/motion';
import { PageHeader } from '@/components/page-header';
import { buttonVariants } from '@/components/ui/button';

export const metadata: Metadata = { title: 'What is a digital public good? · Pipeline' };
const shell = 'mx-auto max-w-7xl px-5 sm:px-8';
const KINDS = ['software', 'data', 'ai', 'content', 'standards'] as const;
const WHY = ['build', 'access', 'together', 'trust', 'local', 'interop'] as const;
const TOP = ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;

export default async function DpgPage() {
  const t = await getTranslations('Pages.dpg');
  const th = await getTranslations('Home');
  const name = (id: string) => CURRENT_STANDARD.indicators.find((i) => i.id === id)?.name ?? id;
  return (
    <main>
      <PageHeader title={t('title')} lede={t('lede')} pip={{ seed: 27 }} />
      <section className={`${shell} grid gap-12 py-20 sm:py-28 lg:grid-cols-[1fr_2fr]`}>
        <p className="text-lg lg:col-start-2">{t('body')}</p>
        <h2 className="text-3xl font-medium sm:text-4xl lg:col-start-1 lg:row-start-2">{t('kindsTitle')}</h2>
        <ul className="divide-y divide-border border-y border-border lg:col-start-2">
          {KINDS.map((k, i) => (
            <Reveal
              as="li"
              key={k}
              delay={i * 0.04}
              className="grid gap-1 py-5 sm:grid-cols-[14rem_1fr] sm:gap-6"
            >
              <h3 className="font-medium">{t(`kinds.${k}.t`)}</h3>
              <p className="text-muted-foreground">{t(`kinds.${k}.b`)}</p>
            </Reveal>
          ))}
        </ul>
      </section>
      <section aria-labelledby="why-h" className="border-y border-border bg-surface">
        <div className={`${shell} py-20 sm:py-28`}>
          <h2 id="why-h" className="text-3xl font-medium sm:text-4xl">
            {t('whyTitle')}
          </h2>
          <ul className="mt-12 grid gap-px overflow-hidden rounded-2xl border border-border bg-border sm:grid-cols-2 lg:grid-cols-3">
            {WHY.map((k) => (
              <li key={k} className="bg-surface p-7">
                <h3 className="font-medium">{t(`why.${k}.t`)}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{t(`why.${k}.b`)}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <section
        aria-labelledby="std-h"
        className={`${shell} grid gap-12 py-20 sm:py-28 lg:grid-cols-[1fr_2fr]`}
      >
        <div>
          <h2 id="std-h" className="text-3xl font-medium sm:text-4xl">
            {t('standardTitle')}
          </h2>
          <p className="mt-4 text-muted-foreground">{t('standardBody')}</p>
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
                <p className="mt-1 text-sm text-muted-foreground">{th(`indicators.${id}`)}</p>
              </div>
            </Reveal>
          ))}
        </ol>
      </section>
      <section className={`${shell} pb-24`}>
        <div className="rounded-3xl border border-border bg-card p-8 sm:p-12">
          <h2 className="text-2xl font-medium sm:text-3xl">{t('ctaTitle')}</h2>
          <p className="mt-3 max-w-[55ch] text-muted-foreground">{t('ctaBody')}</p>
          <Link href="/workspace/projects/new" className={`${buttonVariants({ size: 'lg' })} mt-7`}>
            {th('register')}
            <ArrowRight aria-hidden />
          </Link>
        </div>
      </section>
    </main>
  );
}
