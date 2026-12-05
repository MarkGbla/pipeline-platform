import type { AssessmentService } from '@pipeline/domain';
import { ChevronRight } from 'lucide-react';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Readiness } from '@/components/readiness';
import { StatusBadge } from '@/components/status';
import { Answers } from './answers';
import { Reassess } from './reassess';

type Data = Awaited<ReturnType<AssessmentService['dashboard']>>;
const TOP = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

/** Owner dashboard (P1.10). Every panel has a no-data state; statuses are icon + text. */
export async function Dashboard({ data, canEdit }: { data: Data; canEdit: boolean }) {
  const t = await getTranslations('Dashboard');
  const format = await getFormatter();
  const { current, previous } = data;
  const primary = data.repositories.find((r) => r.isPrimary) ?? data.repositories[0];
  const unhealthy = data.repositories.some((r) => r.connectionHealth !== 'HEALTHY');
  const lastRun = data.runs[0];
  const indicatorName = (id: string) => data.standard.indicators.find((i) => i.id === id)?.name ?? id;
  const overrideById = new Map(data.overrides.map((o) => [o.id, o]));
  const evidenceHref = (e: { path: string | null; commitSha: string | null }) =>
    primary && e.path && e.commitSha
      ? `https://github.com/${primary.fullName}/blob/${e.commitSha}/${e.path}`
      : null;

  return (
    <div className="space-y-8">
      <section
        aria-labelledby="overview-h"
        className="grid gap-8 rounded-2xl border border-border bg-card p-6 sm:grid-cols-[1.4fr_1fr]"
      >
        <h2 id="overview-h" className="sr-only">
          {t('overview')}
        </h2>
        <div>
          {current?.readiness != null ? (
            <Readiness metCount={current.metCount ?? 0} readiness={current.readiness} />
          ) : (
            <p className="text-sm">
              {lastRun?.status === 'QUEUED' || lastRun?.status === 'RUNNING'
                ? t('firstRunning')
                : t('notAssessed')}
            </p>
          )}
          {current?.completedAt && (
            <p className="mt-2 text-xs text-muted-foreground">
              {t('assessedOn', {
                date: format.dateTime(current.completedAt, { dateStyle: 'medium', timeStyle: 'short' }),
                version: current.standardVersion,
              })}
            </p>
          )}
          {unhealthy && (
            <p className="mt-2 text-sm font-medium text-amber-700 dark:text-amber-400">{t('stale')}</p>
          )}
          {current?.aiAvailable === false && <p className="mt-2 text-xs">{t('aiUnavailable')}</p>}
          {lastRun?.status === 'FAILED' && (
            <p role="alert" className="mt-2 text-sm text-destructive">
              {t('lastFailed')}
            </p>
          )}
        </div>
        <div className="space-y-3">
          {canEdit && (
            <Reassess
              projectId={data.project.id}
              cooldownUntil={data.reassess.cooldownUntil?.toISOString() ?? null}
              running={data.reassess.running}
            />
          )}
          {previous && current && (
            <p className="text-sm">
              {t('compare', { before: previous.readiness ?? 0, after: current.readiness ?? 0 })}
            </p>
          )}
        </div>
      </section>

      <section aria-labelledby="ind-h" className="space-y-3">
        <h2 id="ind-h" className="text-lg font-semibold">
          {t('indicators')}
        </h2>
        {!current ? (
          <p className="text-sm text-muted-foreground">{t('noIndicators')}</p>
        ) : (
          <div className="grid gap-3">
            {TOP.map((id) => {
              const ind = current.indicators.find((i) => i.indicator === id);
              const before = previous?.indicators.find((i) => i.indicator === id)?.status;
              const rules = current.rules.filter(
                (r) => r.indicator === id || (id === '9' && r.indicator.startsWith('9')),
              );
              return (
                <details
                  key={id}
                  className="faq group rounded-xl border border-border bg-card transition-colors open:border-[#3a3a3a]"
                >
                  <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 px-4 py-3.5 [&::-webkit-details-marker]:hidden">
                    <span className="flex items-center gap-3 font-medium">
                      <ChevronRight
                        aria-hidden
                        className="size-4 text-muted-foreground transition-transform duration-300 group-open:rotate-90"
                      />
                      <span className="w-4 text-right text-sm text-muted-foreground" data-num>
                        {id}
                      </span>
                      {indicatorName(id)}
                    </span>
                    <span className="flex items-center gap-3">
                      {before && ind && before !== ind.status && (
                        <span className="text-xs text-muted-foreground">
                          {t('changedFrom', { status: t(`status.${before}`) })}
                        </span>
                      )}
                      <StatusBadge status={ind?.status ?? 'NOT_ASSESSED'} />
                    </span>
                  </summary>
                  <ul className="space-y-3 px-4 pb-4">
                    {rules.map((r) => {
                      const ov = r.overrideId ? overrideById.get(r.overrideId) : undefined;
                      return (
                        <li
                          key={r.id}
                          className="rounded-lg border border-border bg-background/60 p-4 text-sm"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-mono text-xs text-muted-foreground">
                              {r.ruleId}
                              {r.mandatory ? '' : ` · ${t('optional')}`}
                            </span>
                            <StatusBadge
                              status={r.applicability === 'NOT_APPLICABLE' ? 'NOT_APPLICABLE' : r.status}
                            />
                          </div>
                          {r.applicabilityRationale && (
                            <p className="mt-1 text-xs">{r.applicabilityRationale}</p>
                          )}
                          {r.findings && <p className="mt-1">{r.findings}</p>}
                          {r.evidence.length > 0 && (
                            <ul className="mt-1 flex flex-wrap gap-x-3 text-xs">
                              {r.evidence.map(({ evidence: e }) => {
                                const href = evidenceHref(e);
                                return (
                                  <li key={e.id}>
                                    {href ? (
                                      <a
                                        href={href}
                                        className="underline"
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
                          {r.gaps.length > 0 && (
                            <p className="mt-1 text-xs">{t('gaps', { items: r.gaps.join('; ') })}</p>
                          )}
                          {r.recommendedActions.length > 0 && (
                            <ul className="mt-1 list-disc pl-5 text-xs">
                              {r.recommendedActions.map((a) => (
                                <li key={a}>{a}</li>
                              ))}
                            </ul>
                          )}
                          {ov && (
                            <p className="mt-1 text-xs italic">
                              {t('override', { rationale: ov.rationale })}
                            </p>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </details>
              );
            })}
          </div>
        )}
      </section>

      <section aria-labelledby="ans-h" className="space-y-3">
        <h2 id="ans-h" className="text-lg font-semibold">
          {t('attestations')}
        </h2>
        <p className="text-sm text-muted-foreground">{t('attestationsHelp')}</p>
        <Answers
          projectId={data.project.id}
          canEdit={canEdit}
          questions={data.standard.questions.filter(
            (q) => q.section === 'indicator' && q.sources.includes('owner_input'),
          )}
          answers={data.answers.map((a) => ({
            questionId: a.questionId,
            value: a.value,
            verified: a.verified,
          }))}
        />
      </section>

      {data.runs.length > 0 && (
        <section aria-labelledby="runs-h">
          <h2 id="runs-h" className="text-lg font-semibold">
            {t('runs')}
          </h2>
          <div className="mt-3 overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-left text-sm">
              <thead className="bg-card text-muted-foreground">
                <tr>
                  <th className="px-4 py-2.5 font-medium">{t('runDate')}</th>
                  <th className="px-4 font-medium">{t('runTrigger')}</th>
                  <th className="px-4 font-medium">{t('runStatus')}</th>
                  <th className="px-4 font-medium">{t('runReadiness')}</th>
                </tr>
              </thead>
              <tbody>
                {data.runs.map((r) => (
                  <tr key={r.id} className="border-t border-border">
                    <td className="px-4 py-2.5">
                      {format.dateTime(r.createdAt, { dateStyle: 'medium', timeStyle: 'short' })}
                      {r.isCurrent && ` · ${t('current')}`}
                    </td>
                    <td className="px-4">{r.trigger}</td>
                    <td className="px-4">{t(`runStatuses.${r.status}`)}</td>
                    <td className="px-4">
                      {r.readiness != null ? `${r.metCount}/9 · ${r.readiness}%` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
