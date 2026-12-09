import { Download } from 'lucide-react';
import { getFormatter, getTranslations } from 'next-intl/server';
import { requireUser } from '@/server/actor';
import { getContainer } from '@/server/container';
import { Lifecycle } from '../lifecycle';
import { Members } from '../members';
import { Repositories } from '../repositories';
import { Runs } from '../runs';

/** Everything an owner sets up once or rarely: team, repositories, history, data and the project's lifecycle. */
export default async function ProjectSettings({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const actor = await requireUser(`/workspace/projects/${id}/settings`);
  const s = getContainer().services;
  const t = await getTranslations('Project');
  const format = await getFormatter();
  // The layout already 404s for non-members, so this cannot fail on access.
  const project = await s.projects.getForOwner(actor, id);
  const live = project.state === 'APPROVED' || project.state === 'SUSPENDED';
  const [team, history, repos, runs] = await Promise.all([
    s.projects.listMembers(actor, id),
    s.admission.history(actor, id),
    s.github.listRepositories(actor, id).catch(() => []),
    live ? s.assessment.dashboard(actor, id).then((d) => d.runs) : Promise.resolve([]),
  ]);
  const me = actor.kind === 'user' ? project.members.find((m) => m.userId === actor.userId)?.role : undefined;
  const canEdit = me === 'OWNER' || me === 'MAINTAINER';
  const editable = project.state === 'DRAFT' || project.state === 'CHANGES_REQUESTED';

  return (
    <div className="space-y-10">
      <section aria-labelledby="repos-h" className="space-y-3">
        <h2 id="repos-h" className="text-lg font-semibold">
          {t('repositories')}
        </h2>
        {editable && canEdit ? (
          <p className="max-w-[70ch] text-sm text-muted-foreground">{t('reposInSetup')}</p>
        ) : (
          <Repositories
            projectId={project.id}
            repos={repos}
            canManage={canEdit}
            locked={['SUBMITTED', 'SCREENING', 'UNDER_REVIEW'].includes(project.state)}
          />
        )}
      </section>

      <Members projectId={project.id} team={team} myRole={me ?? null} />

      {runs.length > 0 && <Runs runs={runs} />}

      {history.reviews.length > 0 && (
        <section aria-labelledby="hist-h" className="space-y-3">
          <h2 id="hist-h" className="text-lg font-semibold">
            {t('history')}
          </h2>
          <ol className="space-y-2 text-sm">
            {history.reviews.map((r, i) => (
              <li key={i} className="rounded-xl border border-border bg-card p-4">
                <span className="font-medium">{t(`decision.${r.decision}`)}</span>
                <span className="text-muted-foreground">
                  {' '}
                  · {format.dateTime(r.createdAt, { dateStyle: 'medium' })}
                </span>
                {r.rationale && <p className="mt-1 max-w-[70ch] whitespace-pre-wrap">{r.rationale}</p>}
              </li>
            ))}
          </ol>
        </section>
      )}

      {me === 'OWNER' && (
        <section aria-labelledby="data-h" className="space-y-2">
          <h2 id="data-h" className="text-lg font-semibold">
            {t('dataTitle')}
          </h2>
          <p className="max-w-[70ch] text-sm text-muted-foreground">{t('dataHelp')}</p>
          <a
            href={`/api/v1/projects/${id}/export`}
            download
            className="inline-flex items-center gap-1.5 text-sm font-medium underline-offset-4 hover:underline"
          >
            <Download aria-hidden className="size-4" />
            {t('exportProject')}
          </a>
        </section>
      )}

      {me === 'OWNER' && (
        <Lifecycle
          projectId={project.id}
          projectName={project.name}
          state={project.state}
          archivedByAdmin={project.archivedByAdmin}
          deletable={project.state === 'DRAFT' && !project.attestation}
        />
      )}
    </div>
  );
}
