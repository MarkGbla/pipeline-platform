import { ANONYMOUS, DomainError } from '@pipeline/domain';
import { Download } from 'lucide-react';
import { notFound } from 'next/navigation';
import { getFormatter, getTranslations } from 'next-intl/server';
import { requireUser } from '@/server/actor';
import { getContainer } from '@/server/container';
import { Dashboard } from './dashboard';
import { Members } from './members';
import { Repositories } from './repositories';
import { Wizard } from './wizard';
import { ActivityFeed } from '@/components/activity-feed';
import { FundingList } from '@/components/funding-list';
import { NavLinks } from '@/components/nav-links';

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const actor = await requireUser(`/workspace/projects/${id}`);
  const s = getContainer().services;
  const t = await getTranslations('Project');
  const ts = await getTranslations('Admin.state');
  const format = await getFormatter();
  let project;
  try {
    project = await s.projects.getForOwner(actor, id);
  } catch (e) {
    if (e instanceof DomainError && e.code === 'project.not_found') notFound();
    throw e;
  }
  const [team, history, sdgs, repos, activity, funding] = await Promise.all([
    s.projects.listMembers(actor, id),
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
  const live = project.state === 'APPROVED' || project.state === 'SUSPENDED';

  return (
    <main className="space-y-10">
      <header className="animate-rise space-y-5">
        <div>
          <span className="rounded-full border border-[#3a3a3a] px-2.5 py-0.5 text-xs text-muted-foreground">
            {ts(project.state)}
          </span>
          <h1 className="mt-3 text-3xl font-semibold tracking-[-0.02em] sm:text-4xl">{project.name}</h1>
        </div>
        {live && (
          <nav aria-label={t('sections')} className="border-b border-border">
            <NavLinks
              offset={-1}
              items={[
                { href: `/workspace/projects/${id}`, label: t('overview'), exact: true },
                { href: `/workspace/projects/${id}/roadmap`, label: t('roadmap') },
                { href: `/workspace/projects/${id}/assistant`, label: t('assistant') },
                ...(project.state === 'APPROVED'
                  ? [
                      { href: `/workspace/projects/${id}/showcase`, label: t('showcase') },
                      { href: `/workspace/projects/${id}/rewards`, label: t('rewards') },
                      { href: `/workspace/projects/${id}/application`, label: t('application') },
                    ]
                  : []),
              ]}
            />
          </nav>
        )}
        {me === 'OWNER' && (
          <a
            href={`/api/v1/projects/${id}/export`}
            download
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
          >
            <Download aria-hidden className="size-4" />
            {t('exportProject')}
          </a>
        )}
      </header>

      {project.state === 'CHANGES_REQUESTED' && lastReview?.rationale && (
        <section role="status" className="rounded-2xl border border-amber-300/30 bg-amber-300/[0.06] p-5">
          <h2 className="font-semibold">{t('changesRequested')}</h2>
          <p className="mt-1 text-sm whitespace-pre-wrap">{lastReview.rationale}</p>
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
          repositories={
            <Repositories
              projectId={project.id}
              repos={repos}
              canManage={me === 'OWNER' || me === 'MAINTAINER'}
            />
          }
        />
      ) : ['SUBMITTED', 'SCREENING', 'UNDER_REVIEW'].includes(project.state) ? (
        <section className="rounded-2xl border border-violet/30 bg-violet/[0.06] p-5">
          <h2 className="font-semibold">{t('inReview')}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{t('inReviewHelp')}</p>
        </section>
      ) : project.state === 'REJECTED' ? (
        <section className="rounded-2xl border border-border bg-card p-5">
          <h2 className="font-semibold">{t('rejected')}</h2>
          {lastReview?.rationale && (
            <p className="mt-1 text-sm whitespace-pre-wrap">{lastReview.rationale}</p>
          )}
        </section>
      ) : project.state === 'APPROVED' || project.state === 'SUSPENDED' ? (
        <Dashboard data={await s.assessment.dashboard(actor, id)} canEdit={canEdit} />
      ) : null}

      {!editable && (
        <section aria-labelledby="repos-h" className="space-y-3">
          <h2 id="repos-h" className="text-lg font-semibold">
            {t('repositories')}
          </h2>
          <Repositories projectId={project.id} repos={repos} canManage={canEdit} />
        </section>
      )}

      <Members projectId={project.id} team={team} myRole={me ?? null} />

      {history.reviews.length > 0 && (
        <section aria-labelledby="hist-h">
          <h2 id="hist-h" className="text-lg font-semibold">
            {t('history')}
          </h2>
          <ol className="mt-2 space-y-2 text-sm">
            {history.reviews.map((r, i) => (
              <li key={i} className="rounded-xl border border-border bg-card p-4">
                <span className="font-medium">{t(`decision.${r.decision}`)}</span> ·{' '}
                {format.dateTime(r.createdAt, { dateStyle: 'medium' })}
                {r.rationale && <p className="mt-1 whitespace-pre-wrap">{r.rationale}</p>}
              </li>
            ))}
          </ol>
        </section>
      )}
      <FundingList rows={funding} />
      {activity && project.state !== 'DRAFT' && <ActivityFeed feed={activity} />}
    </main>
  );
}
