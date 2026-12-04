import { DomainError, type EligibilityItem, type EligibilityReport } from '@pipeline/domain';
import { notFound } from 'next/navigation';
import { getFormatter, getTranslations } from 'next-intl/server';
import { currentActor } from '@/server/actor';
import { getContainer } from '@/server/container';
import { StepUp } from '../../step-up';
import { DecisionForm, ModerationForm } from './actions';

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
    if (e instanceof DomainError && e.code === 'project.not_found') notFound();
    throw e;
  }
  const { project, screening, reviews, attestation } = detail;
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

      {project.state === 'UNDER_REVIEW' && <DecisionForm projectId={project.id} />}
      {(project.state === 'APPROVED' || project.state === 'SUSPENDED') && (
        <ModerationForm projectId={project.id} state={project.state} />
      )}
    </main>
  );
}
