import { CURRENT_STANDARD } from '@pipeline/dpg-standard';
import { ArrowUpRight, CircleCheck, CircleDashed } from 'lucide-react';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Reveal } from '@/components/motion';
import { PageHeader } from '@/components/page-header';
import { REPO } from '@/components/site-footer';

export const metadata: Metadata = { title: 'Pipeline against the DPG Standard · Pipeline' };
const TOP = ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;

/** Pipeline's own register (docs/compliance), summarised. Update the copy in Pages.compliance with the register. */
export default async function CompliancePage() {
  const t = await getTranslations('Pages.compliance');
  const name = (id: string) => CURRENT_STANDARD.indicators.find((i) => i.id === id)?.name ?? id;
  const openOf = (id: string) => t.raw(`items.${id}.open`) as string[];
  const openCount = TOP.filter((id) => openOf(id).length > 0).length;
  return (
    <main>
      <PageHeader title={t('title')} lede={t('lede')} pip={{ seed: 61, mood: 'thinking' }} />
      <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-20">
        <p className="text-sm text-muted-foreground">{t('summary', { open: openCount })}</p>
        <ol className="mt-6 divide-y divide-border border-y border-border">
          {TOP.map((id, i) => {
            const open = openOf(id);
            return (
              <Reveal
                as="li"
                key={id}
                delay={Math.min(i, 4) * 0.04}
                className="grid gap-6 py-8 lg:grid-cols-[3rem_1fr_1fr] lg:gap-10"
              >
                <span className="text-2xl font-medium text-muted-foreground" data-num>
                  {id}
                </span>
                <div>
                  <h2 className="text-xl font-medium">{name(id)}</h2>
                  <p className="mt-3 flex gap-2 text-sm">
                    <CircleCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-primary" />
                    <span>
                      <span className="sr-only">{t('done')}: </span>
                      {t(`items.${id}.done`)}
                    </span>
                  </p>
                  <a
                    href={`${REPO}/blob/main/docs/compliance/indicator-${id}.md`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
                  >
                    {t('evidence')}
                    <ArrowUpRight aria-hidden className="size-3.5" />
                  </a>
                </div>
                <div>
                  <h3 className="text-sm text-muted-foreground">{open.length ? t('open') : t('none')}</h3>
                  {open.length > 0 && (
                    <ul className="mt-2 space-y-2 text-sm">
                      {open.map((o) => (
                        <li key={o} className="flex gap-2">
                          <CircleDashed aria-hidden className="mt-0.5 size-4 shrink-0 text-amber-300" />
                          {o}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </Reveal>
            );
          })}
        </ol>
      </div>
    </main>
  );
}
