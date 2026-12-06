import type { EligibilityItem, EligibilityReport } from '@pipeline/domain';
import { TriangleAlert } from 'lucide-react';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Readiness } from '@/components/readiness';
import { StatusBadge } from '@/components/status';
import { currentActor } from '@/server/actor';
import { getContainer } from '@/server/container';
import { AdminPage, Facts, guarded, Panel, Pill, STEP_UP, StatePill, StepUpPage } from '../../ui';
import { DecisionForm, ModerationForm, OverrideRule, SponsorshipForm, VerifyAnswer } from './actions';

const SECTIONS = [
  'publicPurpose',
  'sdgRelevance',
  'maturity',
  'openSourceIntent',
  'ownershipSignals',
  'harmfulUseConcerns',
  'dpgPathway',
] as const;

export default async function ReviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = await getTranslations('Admin');
  const tp = await getTranslations('AdminPages');
  const format = await getFormatter();
  const back = { href: '/admin/admissions', label: tp('back') };
  const detail = await guarded(
    async () => getContainer().services.admission.reviewDetail(await currentActor(), id),
    ['project.not_found'],
  );
  if (detail === STEP_UP) return <StepUpPage title={tp('back')} />;
  const { project, screening, reviews, attestation } = detail;
  const live = project.state === 'APPROVED' || project.state === 'SUSPENDED';
  const inReview = project.state === 'UNDER_REVIEW';
  // In review this is the preliminary check, run after screening so the decision has a score behind it.
  const review =
    live || inReview ? await getContainer().services.assessment.reviewView(await currentActor(), id) : null;
  const report = screening?.status === 'COMPLETED' ? (screening.findings as EligibilityReport) : null;
  const items = report ? SECTIONS.map((k) => report[k] as EligibilityItem & { concern?: boolean }) : [];
  const confident = items.filter((i) => i.confidence !== 'low').length;
  const gaps = items.filter((i) => i.missingEvidence.length > 0).length;
  const harm = items.some((i) => i.concern);

  return (
    <AdminPage
      title={project.name}
      back={back}
      lede={
        <span className="flex flex-wrap items-center gap-2 text-sm">
          <StatePill state={project.state} />
          {t('revision', { n: project.revision })}
        </span>
      }
    >
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_26rem]">
        <div className="min-w-0 space-y-6">
          {inReview && (
            <Panel id="glance-h" title={t('glance.title')}>
              <div className="grid gap-6 border-t border-border p-6 md:grid-cols-2 md:gap-8">
                <div className="space-y-2">
                  <h3 className="text-sm text-muted-foreground">{t('glance.readiness')}</h3>
                  {review?.current?.readiness != null ? (
                    <>
                      <Readiness
                        metCount={review.current.metCount ?? 0}
                        readiness={review.current.readiness}
                      />
                      {review.current.aiAvailable === false && (
                        <p className="text-xs text-amber-300">{t('glance.aiOff')}</p>
                      )}
                    </>
                  ) : (
                    <p className="text-sm">{t('glance.readinessPending')}</p>
                  )}
                </div>
                <div className="space-y-2 md:border-l md:border-border md:pl-8">
                  <h3 className="text-sm text-muted-foreground">{t('glance.screening')}</h3>
                  {report ? (
                    <ul className="space-y-1.5 text-sm" data-num>
                      <li>{t('glance.confident', { n: confident, total: items.length })}</li>
                      <li className={gaps ? 'text-amber-300' : ''}>{t('glance.gaps', { n: gaps })}</li>
                      <li className={harm ? 'flex items-center gap-1.5 font-medium text-destructive' : ''}>
                        {harm && <TriangleAlert aria-hidden className="size-4 shrink-0" />}
                        {t(harm ? 'glance.harm' : 'glance.noHarm')}
                      </li>
                    </ul>
                  ) : (
                    <p className="text-sm">
                      {t(screening?.status === 'UNAVAILABLE' ? 'screeningUnavailable' : 'screeningPending')}
                    </p>
                  )}
                </div>
              </div>
              <p className="border-t border-border px-6 py-3 text-xs text-muted-foreground">
                {t('glance.note')}
              </p>
            </Panel>
          )}

          <Panel id="form-h" title={t('submission')}>
            <div className="border-t border-border p-6">
              <Facts
                items={[
                  [t('summary'), project.summary],
                  [t('category'), project.category],
                  [t('problem'), project.problem],
                  [t('intendedUsers'), project.intendedUsers],
                  [t('maturity'), project.maturity],
                  [t('license'), project.license],
                  [
                    t('sdgs'),
                    project.sdgs
                      .map((s) => `SDG ${s.sdgId}${s.rationale ? `: ${s.rationale}` : ''}`)
                      .join('\n'),
                  ],
                  [
                    t('attestation'),
                    attestation &&
                      `${attestation.textVersion}, ${format.dateTime(attestation.acceptedAt, { dateStyle: 'medium' })}`,
                  ],
                ]}
              />
            </div>
          </Panel>

          <Panel
            id="screen-h"
            title={t('screeningTitle')}
            aside={<span className="text-sm text-muted-foreground">{t('screeningAdvisory')}</span>}
          >
            <div className="border-t border-border p-6">
              {!screening && <p className="text-sm text-muted-foreground">{t('screeningPending')}</p>}
              {screening?.status === 'UNAVAILABLE' && (
                <p className="rounded-xl border border-dashed border-line p-4 text-sm text-muted-foreground">
                  {t('screeningUnavailable')}
                </p>
              )}
              {report && (
                <div className="grid gap-3 md:grid-cols-2">
                  {SECTIONS.map((k) => {
                    const item: EligibilityItem & { concern?: boolean } = report[k];
                    return (
                      <article
                        key={k}
                        className={`rounded-xl border p-4 ${item.concern ? 'border-destructive/50 bg-destructive/[0.05]' : 'border-border bg-background/40'}`}
                      >
                        <h3 className="flex flex-wrap items-center gap-2 text-sm font-medium">
                          {t(`section.${k}`)}
                          <Pill>{t(`confidence.${item.confidence}`)}</Pill>
                          {item.concern && (
                            <Pill tone="danger">
                              <TriangleAlert aria-hidden className="size-3" />
                              {t('harmFlag')}
                            </Pill>
                          )}
                        </h3>
                        <p className="mt-2 text-sm whitespace-pre-wrap">{item.finding}</p>
                        {item.evidenceRefs.length > 0 && (
                          <p className="mt-2 font-mono text-xs break-all text-muted-foreground">
                            {item.evidenceRefs.join(', ')}
                          </p>
                        )}
                        {item.missingEvidence.length > 0 && (
                          <p className="mt-2 text-xs text-amber-300">
                            {t('missing', { items: item.missingEvidence.join('; ') })}
                          </p>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </Panel>

          {review && (
            <Panel
              id="assess-h"
              title={t(inReview ? 'preliminaryAssessment' : 'assessment')}
              aside={
                review.current && (
                  <span className="text-sm text-muted-foreground" data-num>
                    {t('readinessLine', {
                      met: review.current.metCount ?? 0,
                      pct: review.current.readiness ?? 0,
                    })}
                  </span>
                )
              }
            >
              {!review.current ? (
                <p className="border-t border-border p-6 text-sm text-muted-foreground">
                  {t('noAssessment')}
                </p>
              ) : (
                <ul className="divide-y divide-border border-t border-border">
                  {review.current.rules
                    .filter((r) => r.applicability === 'APPLICABLE')
                    .map((r) => (
                      <li key={r.id} className="px-6 py-4 text-sm">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <code className="text-xs">{r.ruleId}</code>
                          <StatusBadge status={r.status} />
                        </div>
                        {r.findings && <p className="mt-1 text-sm text-muted-foreground">{r.findings}</p>}
                        {!inReview && (
                          <OverrideRule
                            ruleResultId={r.id}
                            evidence={r.evidence.map(({ evidence: e }) => ({ id: e.id, ref: e.ref }))}
                          />
                        )}
                      </li>
                    ))}
                </ul>
              )}
            </Panel>
          )}

          {review && !inReview && (
            <Panel id="answers-h" title={t('answers')}>
              {review.answers.length === 0 ? (
                <p className="border-t border-border p-6 text-sm text-muted-foreground">{t('noAnswers')}</p>
              ) : (
                <ul className="divide-y divide-border border-t border-border">
                  {review.answers.map((a) => (
                    <li key={a.questionId} className="flex flex-wrap items-start gap-x-6 gap-y-2 px-6 py-4">
                      <div className="min-w-0 flex-1 text-sm">
                        <p className="text-xs text-muted-foreground">
                          {review.questions.find((q) => q.id === a.questionId)?.text ?? a.questionId}
                        </p>
                        <p className="mt-1 whitespace-pre-wrap">
                          {typeof a.value === 'string' ? a.value : JSON.stringify(a.value)}
                        </p>
                      </div>
                      {a.verifiedAt ? (
                        <Pill tone="lime">{t('verifiedLabel')}</Pill>
                      ) : (
                        <VerifyAnswer projectId={project.id} questionId={a.questionId} />
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          )}
        </div>

        <aside aria-label={tp('decisions')} className="space-y-6 xl:sticky xl:top-24">
          {project.state === 'UNDER_REVIEW' && <DecisionForm projectId={project.id} />}
          {(live || (project.state === 'ARCHIVED' && project.archivedByAdmin)) && (
            <ModerationForm
              projectId={project.id}
              state={project.state as 'APPROVED' | 'SUSPENDED' | 'ARCHIVED'}
            />
          )}
          {project.state === 'APPROVED' && (
            <SponsorshipForm projectId={project.id} enabled={project.sponsorshipEnabled} />
          )}
          <Panel id="hist-h" title={t('history')}>
            {reviews.length === 0 ? (
              <p className="px-6 pb-6 text-sm text-muted-foreground">{t('historyEmpty')}</p>
            ) : (
              <ol className="space-y-4 px-6 pb-6">
                {reviews.map((r) => (
                  <li key={r.id} className="text-sm">
                    <p className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="font-medium">{t(`decision.${r.decision}`)}</span>
                      <span className="text-xs text-muted-foreground">
                        {format.dateTime(r.createdAt, { dateStyle: 'medium', timeStyle: 'short' })}
                      </span>
                    </p>
                    {r.rationale && (
                      <p className="mt-1 whitespace-pre-wrap text-muted-foreground">{r.rationale}</p>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </Panel>
        </aside>
      </div>
    </AdminPage>
  );
}
