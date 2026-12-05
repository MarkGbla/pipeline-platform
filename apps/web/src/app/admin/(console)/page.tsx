import { DomainError } from '@pipeline/domain';
import { ArrowRight, TriangleAlert } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getFormatter, getNow, getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { CountUp } from '@/components/motion';
import { currentActor } from '@/server/actor';
import { getContainer } from '@/server/container';
import { StepUp } from './step-up';

type Overview = Awaited<ReturnType<ReturnType<typeof getContainer>['services']['adminOverview']['overview']>>;

const ATTENTION: { key: keyof Overview['attention']; href: string }[] = [
  { key: 'harmFlags', href: '/admin/admissions?f=harm' },
  { key: 'orgVerifications', href: '/admin/verifications' },
  { key: 'reports', href: '/admin/moderation' },
  { key: 'privacyRequests', href: '/admin/privacy' },
  { key: 'failedJobs', href: '/admin/jobs' },
];

export default async function AdminHome() {
  const t = await getTranslations('AdminHome');
  const format = await getFormatter();
  const header = (
    <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-2">
      <div>
        <h1 className="text-3xl font-medium tracking-[-0.02em]">{t('title')}</h1>
        <p className="mt-2 max-w-[60ch] text-muted-foreground">{t('lede')}</p>
      </div>
      <p className="text-sm text-muted-foreground">
        {format.dateTime(await getNow(), { dateStyle: 'full' })}
      </p>
    </header>
  );
  let o: Overview;
  try {
    o = await getContainer().services.adminOverview.overview(await currentActor());
  } catch (e) {
    if (e instanceof DomainError && e.code === 'auth.step_up_required')
      return (
        <main className="space-y-8">
          {header}
          <StepUp />
        </main>
      );
    if (e instanceof DomainError && e.kind === 'FORBIDDEN') notFound();
    throw e;
  }
  const { stats } = o;
  const money = stats.committed.map((c) =>
    // shortcut: assumes 2-decimal minor units (true for USD, EUR, SLE); use Intl's currency digits if JPY-style funders arrive.
    format.number(Number(c.totalMinor) / 100, {
      style: 'currency',
      currency: c.currency,
      maximumFractionDigits: 0,
    }),
  );
  const agreements = stats.committed.reduce((a, c) => a + c.count, 0);

  return (
    <main className="space-y-8">
      {header}

      <section aria-label={t('stats')} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          href="/admin/admissions"
          label={t('inReview')}
          value={<CountUp value={stats.inReview} />}
          note={t('submittedThisWeek', { n: stats.submittedThisWeek })}
          lead={stats.inReview > 0}
        />
        <Stat
          label={t('live')}
          value={<CountUp value={stats.live} />}
          note={t('approvedThisMonth', { n: stats.approvedThisMonth })}
        />
        <Stat
          label={t('contributors')}
          value={<CountUp value={stats.contributors} />}
          note={t('activeContributors', { n: stats.activeContributors })}
        />
        <Stat
          label={t('funding')}
          title={t('fundingNote')}
          value={money.length ? <span data-num>{money.join(', ')}</span> : t('fundingNone')}
          note={
            agreements
              ? `${t('fundingAgreements', { n: agreements })}, ${t('inDiscussion', { n: stats.inDiscussion }).toLowerCase()}`
              : t('inDiscussion', { n: stats.inDiscussion })
          }
        />
      </section>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_25rem]">
        <Panel title={t('queue')} id="queue-h" more={{ href: '/admin/admissions', label: t('queueAll') }}>
          {o.queue.length === 0 ? (
            <p className="px-6 pb-6 text-sm text-muted-foreground">{t('queueEmpty')}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[36rem] text-left text-sm">
                <thead className="text-muted-foreground">
                  <tr className="border-y border-border">
                    <th className="py-2.5 pl-6 font-normal">{t('colProject')}</th>
                    <th className="py-2.5 font-normal">{t('colOrg')}</th>
                    <th className="py-2.5 font-normal">{t('colSubmitted')}</th>
                    <th className="py-2.5 pr-6 font-normal">{t('colState')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {o.queue.map((p) => (
                    <tr key={p.id} className="transition-colors hover:bg-white/[0.02]">
                      <td className="py-3.5 pl-6">
                        <Link href={`/admin/admissions/${p.id}`} className="font-medium hover:text-primary">
                          {p.name}
                        </Link>
                        {p.harm && (
                          <span className="mt-1 flex items-center gap-1 text-xs text-destructive">
                            <TriangleAlert aria-hidden className="size-3.5" />
                            {t('harm')}
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 text-muted-foreground">{p.org ?? t('noOrg')}</td>
                      <td className="py-3.5 text-muted-foreground">
                        {p.submittedAt ? format.relativeTime(p.submittedAt) : t('notSubmitted')}
                      </td>
                      <td className="py-3.5 pr-6">
                        <StagePill state={p.state} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>

        <Panel title={t('readiness')} id="ready-h">
          <ReadinessChart r={o.readiness} />
        </Panel>
      </div>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_25rem]">
        <Panel title={t('activity')} id="act-h" more={{ href: '/admin/audit', label: t('activityAll') }}>
          {o.recent.length === 0 ? (
            <p className="px-6 pb-6 text-sm text-muted-foreground">{t('activityEmpty')}</p>
          ) : (
            <ol className="px-6 pb-6">
              {o.recent.map((r, n) => (
                <li key={r.id} className="relative flex gap-4 pb-5 last:pb-0">
                  {n < o.recent.length - 1 && (
                    <span aria-hidden className="absolute top-3 bottom-0 left-[5px] w-px bg-border" />
                  )}
                  <span
                    aria-hidden
                    className={`relative mt-1.5 size-[11px] shrink-0 rounded-full border-2 border-card ${r.actorKind === 'USER' ? 'bg-violet' : 'bg-[#525252]'}`}
                  />
                  <div className="min-w-0 flex-1 text-sm">
                    <p>
                      <span className="font-medium">{r.actor ?? t('system')}</span>{' '}
                      {t.has(`actions.${r.action.replaceAll('.', '_')}`) ? (
                        <span className="text-muted-foreground">
                          {t(`actions.${r.action.replaceAll('.', '_')}`)}
                        </span>
                      ) : (
                        <code className="text-xs text-muted-foreground">{r.action}</code>
                      )}{' '}
                      {r.target && (
                        <Link href={`/admin/admissions/${r.targetId}`} className="hover:text-primary">
                          {r.target}
                        </Link>
                      )}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">{format.relativeTime(r.createdAt)}</p>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </Panel>

        <Panel title={t('attention')} id="att-h">
          <ul className="divide-y divide-border border-t border-border">
            {ATTENTION.map(({ key, href }) => {
              const n = o.attention[key];
              return (
                <li key={key}>
                  <Link
                    href={href}
                    className="group flex items-center gap-3 px-6 py-3.5 text-sm transition-colors hover:bg-white/[0.02]"
                  >
                    <span className={n ? '' : 'text-muted-foreground'}>{t(`att.${key}`)}</span>
                    <span className="ml-auto" data-num>
                      {n ? (
                        <span className="rounded-md bg-primary/12 px-2 py-0.5 font-medium text-primary">
                          {n}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">{t('attentionClear')}</span>
                      )}
                    </span>
                    <ArrowRight
                      aria-hidden
                      className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                    />
                  </Link>
                </li>
              );
            })}
          </ul>
        </Panel>
      </div>
    </main>
  );
}

function Stat({
  label,
  value,
  note,
  href,
  title,
  lead = false,
}: {
  label: string;
  value: ReactNode;
  note: string;
  href?: string;
  title?: string;
  lead?: boolean;
}) {
  const body = (
    <>
      <p className="text-sm text-muted-foreground" title={title}>
        {label}
      </p>
      <p className={`mt-3 text-4xl font-medium tracking-[-0.02em] ${lead ? 'text-primary' : ''}`}>{value}</p>
      <p className="mt-2 text-sm text-muted-foreground">{note}</p>
    </>
  );
  const box = 'block rounded-2xl border border-border bg-card p-5';
  return href ? (
    <Link href={href} className={`${box} transition-colors hover:border-line`}>
      {body}
    </Link>
  ) : (
    <div className={box}>{body}</div>
  );
}

function Panel({
  title,
  id,
  more,
  children,
}: {
  title: string;
  id: string;
  more?: { href: string; label: string };
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="min-w-0 rounded-2xl border border-border bg-card">
      <div className="flex items-center justify-between gap-4 px-6 pt-5 pb-4">
        <h2 id={id} className="font-medium">
          {title}
        </h2>
        {more && (
          <Link
            href={more.href}
            className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          >
            {more.label}
            <ArrowRight aria-hidden className="size-3.5" />
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

async function StagePill({ state }: { state: string }) {
  const t = await getTranslations('Admin.state');
  const ready = state === 'UNDER_REVIEW';
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs whitespace-nowrap ${ready ? 'border-violet/40 bg-violet/10 text-violet' : 'border-line text-muted-foreground'}`}
    >
      {t(state)}
    </span>
  );
}

/** Live projects by how many of the nine DPG indicators they meet. 9 of 9 is the one bar in lime. */
async function ReadinessChart({ r }: { r: Overview['readiness'] }) {
  const t = await getTranslations('AdminHome');
  if (r.scored === 0) return <p className="px-6 pb-6 text-sm text-muted-foreground">{t('readinessNone')}</p>;
  const max = Math.max(...r.byMet, 1);
  return (
    <div className="px-6 pb-6">
      <p className="text-2xl font-medium tracking-[-0.01em]" data-num>
        {t('readinessReady', { ready: r.ready, scored: r.scored })}
      </p>
      {r.average !== null && (
        <p className="mt-1 text-sm text-muted-foreground" data-num>
          {t('readinessAvg', { n: r.average })}
        </p>
      )}
      <ol aria-label={t('readinessAxis')} className="mt-6 grid h-36 grid-cols-10 items-end gap-1.5">
        {r.byMet.map((count, met) => (
          <li key={met} className="flex h-full flex-col justify-end">
            <span className="sr-only">{t('readinessBar', { count, met })}</span>
            <span aria-hidden className="mb-1 text-center text-[11px] text-muted-foreground" data-num>
              {count || ''}
            </span>
            <span
              aria-hidden
              className={`animate-bar block origin-bottom rounded-t-[4px] ${met === 9 ? 'bg-primary' : count ? 'bg-[#3a3a3a]' : 'bg-[#1f1f1f]'}`}
              style={{
                height: `${count ? Math.max((count / max) * 86, 6) : 2}%`,
                animationDelay: `${met * 40}ms`,
              }}
            />
          </li>
        ))}
      </ol>
      <div
        aria-hidden
        className="mt-2 grid grid-cols-10 gap-1.5 text-center text-[11px] text-muted-foreground"
      >
        {r.byMet.map((_, met) => (
          <span key={met} data-num className={met === 9 ? 'text-primary' : ''}>
            {met}
          </span>
        ))}
      </div>
      <p aria-hidden className="mt-1 text-center text-xs text-muted-foreground">
        {t('readinessAxis')}
      </p>
    </div>
  );
}
