import { DomainError, type EligibilityItem, type EligibilityReport } from '@pipeline/domain';
import { notFound } from 'next/navigation';
import { getFormatter, getTranslations } from 'next-intl/server';
import { currentActor } from '@/server/actor';
import { getContainer } from '@/server/container';
import { StepUp } from '../../step-up';
import { StatusBadge } from '@/components/status';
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
  const format = await getFormatter();
  let detail;
  try {
    detail = await getContainer().services.admission.reviewDetail(await currentActor(), id);
  } catch (e) {
    if (e instanceof DomainError && e.code === 'auth.step_up_required') return <StepUp />;
    if (e instanceof DomainError && e.kind === 'FORBIDDEN') notFound();
    if (e instanceof DomainError && e.code === 'project.not_found') notFound();
    throw e;
  }
  const { project, screening, reviews, attestation } = detail;
  const review =
    project.state === 'APPROVED' || project.state === 'SUSPENDED'
      ? await getContainer().services.assessment.reviewView(await currentActor(), id)
      : null;
  const report = screening?.status === 'COMPLETED' ? (screening.findings as EligibilityReport) : null;
  const field = (label: string, value: string | null | undefined) => (
    <div>
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 whitespace-pre-wrap text-sm">{value || '—'}</dd>
    </div>
  );

  return (
    <main className="space-y-8">
      <header>
        <h1 className="text-2xl font-semibold">{project.name}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t(`state.${project.state}`)} · {t('revision', { n: project.revision })}
        </p>
      </header>

      <section aria-labelledby="form-h">
        <h2 id="form-h" className="text-lg font-semibold">
          {t('submission')}
        </h2>
        <dl className="mt-3 grid gap-4 sm:grid-cols-2">
          {field(t('summary'), project.summary)}
          {field(t('category'), project.category)}
          {field(t('problem'), project.problem)}
          {field(t('intendedUsers'), project.intendedUsers)}
          {field(t('maturity'), project.maturity)}
          {field(t('license'), project.license)}
          {field(
            t('sdgs'),
            project.sdgs.map((s) => `SDG ${s.sdgId}${s.rationale ? `: ${s.rationale}` : ''}`).join('\n'),
          )}
          {field(
            t('attestation'),
            attestation
              ? `${attestation.textVersion} · ${format.dateTime(attestation.acceptedAt, { dateStyle: 'medium' })}`
              : null,
          )}
        </dl>
      </section>

      <section aria-labelledby="screen-h">
        <h2 id="screen-h" className="text-lg font-semibold">
          {t('screeningTitle')}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">{t('screeningAdvisory')}</p>
        {!screening && <p className="mt-3 text-sm">{t('screeningPending')}</p>}
        {screening?.status === 'UNAVAILABLE' && (
          <p className="mt-3 rounded-md border border-dashed p-3 text-sm">{t('screeningUnavailable')}</p>
        )}
        {report && (
          <div className="mt-3 space-y-3">
            {SECTIONS.map((k) => {
              const item: EligibilityItem & { concern?: boolean } = report[k];
              return (
                <article
                  key={k}
                  className={`rounded-md border p-3 ${item.concern ? 'border-destructive' : ''}`}
                >
                  <h3 className="text-sm font-medium">
                    {t(`section.${k}`)}{' '}
                    <span className="font-normal text-muted-foreground">
                      · {t(`confidence.${item.confidence}`)}
                    </span>
                    {item.concern && <span className="ml-2 text-destructive">{t('harmFlag')}</span>}
                  </h3>
                  <p className="mt-1 text-sm whitespace-pre-wrap">{item.finding}</p>
                  {item.evidenceRefs.length > 0 && (
                    <p className="mt-1 font-mono text-xs text-muted-foreground">
                      {item.evidenceRefs.join(' · ')}
                    </p>
                  )}
                  {item.missingEvidence.length > 0 && (
                    <p className="mt-1 text-xs">{t('missing', { items: item.missingEvidence.join('; ') })}</p>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section aria-labelledby="hist-h">
        <h2 id="hist-h" className="text-lg font-semibold">
          {t('history')}
        </h2>
        {reviews.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">{t('historyEmpty')}</p>
        ) : (
          <ol className="mt-2 space-y-2 text-sm">
            {reviews.map((r) => (
              <li key={r.id} className="rounded-md border p-2">
                <span className="font-medium">{t(`decision.${r.decision}`)}</span> ·{' '}
                {format.dateTime(r.createdAt, { dateStyle: 'medium', timeStyle: 'short' })}
                {r.rationale && <p className="mt-1 whitespace-pre-wrap">{r.rationale}</p>}
              </li>
            ))}
          </ol>
        )}
      </section>

      {review && (
        <section aria-labelledby="assess-h" className="space-y-4">
          <h2 id="assess-h" className="text-lg font-semibold">
            {t('assessment')}
          </h2>
          {!review.current ? (
            <p className="text-sm text-muted-foreground">{t('noAssessment')}</p>
          ) : (
            <>
              <p className="text-sm">
                {t('readinessLine', {
                  met: review.current.metCount ?? 0,
                  pct: review.current.readiness ?? 0,
                })}
              </p>
              <ul className="space-y-2">
                {review.current.rules
                  .filter((r) => r.applicability === 'APPLICABLE')
                  .map((r) => (
                    <li key={r.id} className="rounded-md border p-2 text-sm">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-xs">{r.ruleId}</span>
                        <StatusBadge status={r.status} />
                      </div>
                      {r.findings && <p className="mt-1 text-xs">{r.findings}</p>}
                      <OverrideRule
                        ruleResultId={r.id}
                        evidence={r.evidence.map(({ evidence: e }) => ({ id: e.id, ref: e.ref }))}
                      />
                    </li>
                  ))}
              </ul>
            </>
          )}
          <h3 className="font-semibold">{t('answers')}</h3>
          {review.answers.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t('noAnswers')}</p>
          ) : (
            <ul className="space-y-2">
              {review.answers.map((a) => (
                <li key={a.questionId} className="rounded-md border p-2 text-sm">
                  <p className="text-xs text-muted-foreground">
                    {review.questions.find((q) => q.id === a.questionId)?.text ?? a.questionId}
                  </p>
                  <p className="mt-1 whitespace-pre-wrap">
                    {typeof a.value === 'string' ? a.value : JSON.stringify(a.value)}
                  </p>
                  <div className="mt-1">
                    {a.verifiedAt ? (
                      <span className="text-xs">{t('verifiedLabel')}</span>
                    ) : (
                      <VerifyAnswer projectId={project.id} questionId={a.questionId} />
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {project.state === 'UNDER_REVIEW' && <DecisionForm projectId={project.id} />}
      {(project.state === 'APPROVED' || project.state === 'SUSPENDED') && (
        <ModerationForm projectId={project.id} state={project.state} />
      )}
      {project.state === 'APPROVED' && (
        <SponsorshipForm projectId={project.id} enabled={project.sponsorshipEnabled} />
      )}
    </main>
  );
}
