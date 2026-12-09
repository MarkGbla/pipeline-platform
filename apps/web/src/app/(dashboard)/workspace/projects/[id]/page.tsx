import { ANONYMOUS, DomainError } from '@pipeline/domain';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { Pip } from '@/components/brand/pip';
import { requireUser } from '@/server/actor';
import { getContainer } from '@/server/container';
import { Dashboard } from './dashboard';
import { Lifecycle } from './lifecycle';
import { Repositories } from './repositories';
import { Wizard } from './wizard';
import { ActivityFeed } from '@/components/activity-feed';
import { FundingList } from '@/components/funding-list';
import { ShareLink } from '@/components/share-link';

export default async function ProjectPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ indicator?: string }>;
}) {
  const { id } = await params;
  const { indicator } = await searchParams;
  const actor = await requireUser(`/workspace/projects/${id}`);
  const s = getContainer().services;
  const t = await getTranslations('Project');
  let project;
  try {
    project = await s.projects.getForOwner(actor, id);
  } catch (e) {
    if (e instanceof DomainError && e.code === 'project.not_found') notFound();
    throw e;
  }
  const [history, sdgs, repos, activity, funding] = await Promise.all([
    s.admission.history(actor, id),
    s.sdgs.list(ANONYMOUS),
    s.github.listRepositories(actor, id).catch(() => []),
    s.activity.projectFeed(actor, id).catch(() => null),
    s.funding.listForProject(actor, id).catch(() => []),
  ]);
  const me = actor.kind === 'user' ? project.members.find((m) => m.userId === actor.userId)?.role : undefined;
  const editable = project.state === 'DRAFT' || project.state === 'CHANGES_REQUESTED';
  const canEdit = me === 'OWNER' || me === 'MAINTAINER';
  const lastReview = history.reviews.at(-1);

  return (
    <div className="space-y-10">
      {project.state === 'ARCHIVED' && me === 'OWNER' && (
        <Lifecycle
          projectId={project.id}
          projectName={project.name}
          state={project.state}
          archivedByAdmin={project.archivedByAdmin}
          deletable={false}
        />
      )}

      {project.state === 'CHANGES_REQUESTED' && lastReview?.rationale && (
        <section role="status" className="rounded-2xl border border-amber-300/30 bg-amber-300/[0.06] p-5">
          <h2 className="font-semibold">{t('changesRequested')}</h2>
          <p className="mt-1 max-w-[70ch] text-sm whitespace-pre-wrap">{lastReview.rationale}</p>
        </section>
      )}

      {editable && canEdit ? (
        <Wizard
          project={{
            id: project.id,
            revision: project.revision,
            name: project.name,
            summary: project.summary,
            problem: project.problem,
            intendedUsers: project.intendedUsers,
            category: project.category,
            maturity: project.maturity,
            license: project.license,
            links: (project.links ?? {}) as Record<string, string>,
            sdgs: project.sdgs,
          }}
          sdgOptions={sdgs.map((x) => ({ id: x.id, label: `${x.code} ${x.title}` }))}
          attested={project.attestation?.textVersion === project.attestationRequired.version}
          attestation={project.attestationRequired}
          isOwner={me === 'OWNER'}
          hasRepository={repos.length > 0}
          repositories={
            <Repositories
              projectId={project.id}
              repos={repos}
              canManage={me === 'OWNER' || me === 'MAINTAINER'}
            />
          }
        />
      ) : ['SUBMITTED', 'SCREENING', 'UNDER_REVIEW'].includes(project.state) ? (
        <section className="flex items-center justify-between gap-3 rounded-2xl border border-violet/30 bg-violet/[0.06] p-5">
          <div>
            <h2 className="font-semibold">{t('inReview')}</h2>
            <p className="mt-1 max-w-[70ch] text-sm text-muted-foreground">{t('inReviewHelp')}</p>
          </div>
          <Pip mood={project.state === 'SUBMITTED' ? 'success' : 'progress'} className="size-16 shrink-0" />
        </section>
      ) : project.state === 'REJECTED' ? (
        <section className="rounded-2xl border border-border bg-card p-5">
          <h2 className="font-semibold">{t('rejected')}</h2>
          {lastReview?.rationale && (
            <p className="mt-1 max-w-[70ch] text-sm whitespace-pre-wrap">{lastReview.rationale}</p>
          )}
        </section>
      ) : project.state === 'APPROVED' || project.state === 'SUSPENDED' ? (
        <>
          {project.state === 'APPROVED' && project.visibility === 'PUBLIC' && (
            <section
              aria-labelledby="public-h"
              className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card px-5 py-4"
            >
              <div className="min-w-0 space-y-0.5">
                <h2 id="public-h" className="font-medium">
                  {t('publicTitle')}
                </h2>
                <p className="text-sm text-muted-foreground">{t('publicBody')}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <a href={`/projects/${project.slug}`} className="text-sm underline-offset-4 hover:underline">
                  {t('publicView')}
                </a>
                <ShareLink path={`/projects/${project.slug}`} title={project.name} />
              </div>
            </section>
          )}
          <Dashboard
            data={await s.assessment.dashboard(actor, id)}
            canEdit={canEdit}
            openIndicator={indicator}
          />
        </>
      ) : null}

      <FundingList rows={funding} />
      {activity && project.state !== 'DRAFT' && <ActivityFeed feed={activity} />}
    </div>
  );
}
