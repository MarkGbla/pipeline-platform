import type { AssessmentService } from '@pipeline/domain';
import { CURRENT_STANDARD } from '@pipeline/dpg-standard';
import { ArrowRight, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Readiness } from '@/components/readiness';
import { StatusBadge } from '@/components/status';
import { buttonVariants } from '@/components/ui/button';
import { IndicatorAnswers } from './answers';
import { Reassess } from './reassess';
import { PipeMosaic } from '@/components/brand/pipe-mosaic';

type Data = Awaited<ReturnType<AssessmentService['dashboard']>>;
const TOP = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
const DONE = new Set(['MET', 'NOT_APPLICABLE']);
const ruleLabel = new Map(CURRENT_STANDARD.rules.map((r) => [r.id, r.evidence.join('; ')]));

/**
 * Owner dashboard (P1.10): where the project stands, the one thing to do next, then each indicator with its
 * findings and the owner's own answers. Statuses are icon + text.
 */
export async function Dashboard({
  data,
  canEdit,
  openIndicator,
}: {
  data: Data;
  canEdit: boolean;
  openIndicator?: string;
}) {
  const t = await getTranslations('Dashboard');
  const format = await getFormatter();
  const { current, previous } = data;
  const base = `/workspace/projects/${data.project.id}`;
  const primary = data.repositories.find((r) => r.isPrimary) ?? data.repositories[0];
  const unhealthy = data.repositories.some((r) => r.connectionHealth !== 'HEALTHY');
  const lastRun = data.runs[0];
  const pending = lastRun?.status === 'QUEUED' || lastRun?.status === 'RUNNING';
  const indicatorName = (id: string) => data.standard.indicators.find((i) => i.id === id)?.name ?? id;
  const overrideById = new Map(data.overrides.map((o) => [o.id, o]));
  const evidenceHref = (e: { path: string | null; commitSha: string | null }) =>
    primary && e.path && e.commitSha
      ? `https://github.com/${primary.fullName}/blob/${e.commitSha}/${e.path}`
      : null;
  const ownerQuestions = data.standard.questions.filter(
    (q) => q.section === 'indicator' && q.sources.includes('owner_input'),
  );
  const answered = new Set(data.answers.map((a) => a.questionId));
  const openQuestions = (id: string) =>
    ownerQuestions.filter((q) => q.indicator === id && !answered.has(q.id));
  const statusOf = (id: string) =>
    current?.indicators.find((i) => i.indicator === id)?.status ?? 'NOT_ASSESSED';

  // The one next step, in the order that unblocks the most: a broken repository, no check yet, the first
  // unfinished indicator (its own questions first, then its tasks), and finally the application.
  const gap = TOP.find((id) => !DONE.has(statusOf(id)) && statusOf(id) !== 'HUMAN_VERIFICATION_REQUIRED');
  const next = unhealthy
    ? {
        title: t('next.reconnect'),
        body: t('next.reconnectHelp'),
        href: `${base}/settings`,
        cta: t('next.reconnectCta'),
      }
    : !current
      ? null
      : gap && openQuestions(gap).length > 0
        ? {
            title: t('next.answer', { n: openQuestions(gap).length, name: indicatorName(gap) }),
            body: t('next.answerHelp'),
            href: `${base}?indicator=${gap}#indicator-${gap}`,
            cta: t('next.answerCta'),
          }
        : gap
          ? {
              title: t('next.tasks', { name: indicatorName(gap) }),
              body: t('next.tasksHelp'),
              href: `${base}/roadmap`,
              cta: t('next.tasksCta'),
            }
          : {
              title: t('next.apply'),
              body: t('next.applyHelp'),
              href: `${base}/application`,
              cta: t('next.applyCta'),
            };

  return (
    <div className="space-y-10">
      <section
        aria-labelledby="overview-h"
        className="grid gap-8 rounded-2xl border border-border bg-card p-5 sm:p-6 md:grid-cols-[1.2fr_1fr]"
      >
        <h2 id="overview-h" className="sr-only">
          {t('overview')}
        </h2>
        <div className="space-y-3">
          {current?.readiness != null ? (
            <Readiness metCount={current.metCount ?? 0} readiness={current.readiness} />
          ) : (
            <div className="space-y-3">
              <p className="text-sm">{pending ? t('firstRunning') : t('notAssessed')}</p>
              <PipeMosaic
                seed={9}
                mood={pending ? 'thinking' : 'idle'}
                cols={9}
                rows={4}
                className="w-full max-w-sm"
              />
            </div>
          )}
          <div className="space-y-1 text-xs text-muted-foreground">
            {current?.completedAt && (
              <p>
                {t('assessedOn', {
                  date: format.dateTime(current.completedAt, { dateStyle: 'medium', timeStyle: 'short' }),
                  version: current.standardVersion,
                })}
              </p>
            )}
            {previous && current && (
              <p>{t('compare', { before: previous.readiness ?? 0, after: current.readiness ?? 0 })}</p>
            )}
          </div>
          {unhealthy && <p className="text-sm font-medium text-amber-300">{t('stale')}</p>}
          {current?.aiAvailable === false && <p className="text-xs">{t('aiUnavailable')}</p>}
          {lastRun?.status === 'FAILED' && (
            <p role="status" className="max-w-[60ch] text-sm text-destructive">
              {current ? t('lastFailedKept') : t('lastFailed')}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-5 md:border-l md:border-border md:pl-8">
          {next && (
            <div className="space-y-2">
              <h3 className="text-sm text-muted-foreground">{t('next.label')}</h3>
              <p className="text-lg font-medium text-balance">{next.title}</p>
              <p className="max-w-[48ch] text-sm text-muted-foreground">{next.body}</p>
              <Link href={next.href} className={`${buttonVariants()} mt-2`}>
                {next.cta}
                <ArrowRight aria-hidden data-icon="inline-end" className="size-4" />
              </Link>
            </div>
          )}
          {canEdit && (
            <div className={next ? 'border-t border-border pt-4' : ''}>
              <Reassess
                projectId={data.project.id}
                cooldownUntil={data.reassess.cooldownUntil?.toISOString() ?? null}
                running={data.reassess.running}
                primary={!next}
              />
            </div>
          )}
        </div>
      </section>

      <section aria-labelledby="ind-h" className="space-y-3">
        <div className="space-y-1">
          <h2 id="ind-h" className="text-lg font-semibold">
            {t('indicators')}
          </h2>
          <p className="max-w-[70ch] text-sm text-muted-foreground">{t('indicatorsHelp')}</p>
        </div>
        {!current ? (
          <p className="text-sm text-muted-foreground">{t('noIndicators')}</p>
        ) : (
          <div className="grid gap-2">
            {TOP.map((id) => {
              const status = statusOf(id);
              const before = previous?.indicators.find((i) => i.indicator === id)?.status;
              const rules = current.rules.filter(
                (r) => r.indicator === id || (id === '9' && r.indicator.startsWith('9')),
              );
              const questions = ownerQuestions.filter((q) => q.indicator === id);
              const toAnswer = openQuestions(id).length;
              return (
                <details
                  key={id}
                  id={`indicator-${id}`}
                  open={openIndicator === id}
                  className="faq group scroll-mt-28 rounded-xl border border-border bg-card transition-colors open:border-[#3a3a3a]"
                >
                  <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3.5 [&::-webkit-details-marker]:hidden">
                    <span className="flex min-w-0 items-center gap-3 font-medium">
                      <ChevronRight
                        aria-hidden
                        className="size-4 shrink-0 text-muted-foreground transition-transform duration-300 group-open:rotate-90"
                      />
                      <span className="w-4 shrink-0 text-right text-sm text-muted-foreground tabular-nums">
                        {id}
                      </span>
                      {indicatorName(id)}
                    </span>
                    <span className="flex flex-wrap items-center gap-x-3 gap-y-1 pl-11 sm:pl-0">
                      {canEdit && toAnswer > 0 && (
                        <span className="text-xs text-muted-foreground">
                          {t('toAnswer', { n: toAnswer })}
                        </span>
                      )}
                      {before && before !== status && (
                        <span className="text-xs text-muted-foreground">
                          {t('changedFrom', { status: t(`status.${before}`) })}
                        </span>
                      )}
                      <StatusBadge status={status} />
                    </span>
                  </summary>
                  <div className="space-y-6 px-4 pb-5">
                    {questions.length > 0 && (
                      <IndicatorAnswers
                        projectId={data.project.id}
                        indicator={id}
                        canEdit={canEdit}
                        questions={questions}
                        answers={data.answers
                          .filter((a) => questions.some((q) => q.id === a.questionId))
                          .map((a) => ({ questionId: a.questionId, value: a.value, verified: a.verified }))}
                      />
                    )}
                    {rules.length > 0 && (
                      <div className="space-y-2">
                        <h3 className="text-sm font-medium">{t('checks')}</h3>
                        <ul className="space-y-2">
                          {rules.map((r) => {
                            const ov = r.overrideId ? overrideById.get(r.overrideId) : undefined;
                            return (
                              <li
                                key={r.id}
                                className="space-y-1.5 rounded-lg border border-border bg-background/60 p-4 text-sm"
                              >
                                <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
                                  <span className="max-w-[60ch]" title={r.ruleId}>
                                    {ruleLabel.get(r.ruleId) ?? r.ruleId}
                                    {!r.mandatory && (
                                      <span className="text-muted-foreground"> · {t('optional')}</span>
                                    )}
                                  </span>
                                  <StatusBadge
                                    status={
                                      r.applicability === 'NOT_APPLICABLE' ? 'NOT_APPLICABLE' : r.status
                                    }
                                  />
                                </div>
                                {r.applicabilityRationale && (
                                  <p className="max-w-[70ch] text-xs text-muted-foreground">
                                    {r.applicabilityRationale}
                                  </p>
                                )}
                                {r.findings && <p className="max-w-[70ch]">{r.findings}</p>}
                                {r.gaps.length > 0 && (
                                  <p className="max-w-[70ch] text-xs">
                                    {t('gaps', { items: r.gaps.join('; ') })}
                                  </p>
                                )}
                                {r.recommendedActions.length > 0 && (
                                  <ul className="max-w-[70ch] list-disc space-y-0.5 pl-5 text-xs">
                                    {r.recommendedActions.map((a) => (
                                      <li key={a}>{a}</li>
                                    ))}
                                  </ul>
                                )}
                                {r.evidence.length > 0 && (
                                  <ul className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                                    {r.evidence.map(({ evidence: e }) => {
                                      const href = evidenceHref(e);
                                      return (
                                        <li key={e.id} className="break-all">
                                          {href ? (
                                            <a
                                              href={href}
                                              className="underline underline-offset-2 hover:text-foreground"
                                              rel="noopener noreferrer"
                                              target="_blank"
                                            >
                                              {e.ref}
                                            </a>
                                          ) : (
                                            e.ref
                                          )}
                                          {e.validity !== 'CURRENT' && ` (${t(`validity.${e.validity}`)})`}
                                        </li>
                                      );
                                    })}
                                  </ul>
                                )}
                                {ov && (
                                  <p className="max-w-[70ch] text-xs text-muted-foreground">
                                    {t('override', { rationale: ov.rationale })}
                                  </p>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    )}
                  </div>
                </details>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
