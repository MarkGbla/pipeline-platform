import { CURRENT_STANDARD } from '@pipeline/dpg-standard';
import { DomainError } from '@pipeline/domain';
import { TaskListQuery } from '@pipeline/contracts';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { requireUser } from '@/server/actor';
import { getContainer } from '@/server/container';
import { IssuePublishing, NewTask, PublishIssue, TaskActions } from './actions';
import { AcceptWork, Corrections, Requests } from './team';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/empty-state';

const Badge = ({
  children,
  className = '',
}: {
  children: React.ReactNode;
  variant?: string;
  className?: string;
}) => <span className={`rounded border px-1.5 py-0.5 text-xs ${className}`}>{children}</span>;

const COLUMNS = [
  'PROPOSED',
  'OPEN',
  'ASSIGNED',
  'IN_PROGRESS',
  'IN_REVIEW',
  'CHANGES_REQUESTED',
  'DEFERRED',
  'ACCEPTED',
  'CLOSED',
] as const;
type Guidance = {
  why?: string;
  requirementRef?: string;
  proposedChange?: string;
  affectedFiles?: string[];
  acceptanceCriteria?: string[];
  evidenceNeeded?: string[];
};

export default async function RoadmapPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const actor = await requireUser(`/workspace/projects/${id}/roadmap`);
  const parsed = TaskListQuery.safeParse(await searchParams);
  const filter = parsed.success ? parsed.data : {};
  const t = await getTranslations('Roadmap');
  let data;
  try {
    data = await getContainer().services.tasks.list(actor, id, filter);
  } catch (e) {
    if (e instanceof DomainError && e.code === 'project.not_found') notFound();
    throw e;
  }
  const { tasks, canManage } = data;
  const s = getContainer().services;
  const [publishing, repos] = await Promise.all([
    s.tasks.issuePublishing(actor, id),
    s.github.listRepositories(actor, id).catch(() => []),
  ]);
  const repoById = new Map(repos.map((r) => [r.id, r.fullName]));
  const team = canManage ? await s.contributions.teamView(actor, id) : { assignments: [], corrections: [] };
  const byTask = new Map<string, typeof team.assignments>();
  for (const a of team.assignments) byTask.set(a.taskId, [...(byTask.get(a.taskId) ?? []), a]);
  const skills = [...new Set(tasks.flatMap((x) => x.skills))].sort();
  const rules = CURRENT_STANDARD.rules.map((r) => ({
    id: r.id,
    label: `${r.indicator.replace(/[abc]$/, '')}. ${r.evidence[0]}`,
  }));
  const indicatorName = (ruleId: string) => {
    const n = ruleId.match(/^I(\d)/)?.[1] ?? '';
    return CURRENT_STANDARD.indicators.find((i) => i.id === n)?.name ?? ruleId;
  };

  return (
    <div className="space-y-8">
      <header className="space-y-1">
        <h2 className="text-xl font-semibold">{t('title')}</h2>
        <p className="max-w-[70ch] text-sm text-muted-foreground">{t('help')}</p>
      </header>

      <form
        className="grid grid-cols-2 items-end gap-3 text-sm sm:flex sm:flex-wrap"
        role="search"
        aria-label={t('filters')}
      >
        <label className="col-span-2 flex flex-col gap-1.5 sm:min-w-64">
          {t('indicator')}
          <select name="indicator" defaultValue={filter.indicator ?? ''} className="field w-full">
            <option value="">{t('any')}</option>
            {CURRENT_STANDARD.indicators.map((i) => (
              <option key={i.id} value={i.id}>
                {i.id}. {i.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5">
          {t('priority')}
          <select name="priority" defaultValue={filter.priority ?? ''} className="field w-full">
            <option value="">{t('any')}</option>
            {(['HIGH', 'MEDIUM', 'LOW'] as const).map((p) => (
              <option key={p} value={p}>
                {t(`priorities.${p}`)}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5">
          {t('skill')}
          <select name="skill" defaultValue={filter.skill ?? ''} className="field w-full">
            <option value="">{t('any')}</option>
            {skills.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <Button type="submit" variant="outline" className="col-span-2 sm:col-auto">
          {t('apply')}
        </Button>
      </form>

      {canManage && (
        <div className="flex flex-wrap items-start gap-6">
          <NewTask projectId={id} rules={rules} />
          <IssuePublishing projectId={id} enabled={publishing.enabled} />
        </div>
      )}

      {team.corrections.length > 0 && (
        <Corrections
          items={team.corrections.map((c) => ({
            id: c.id,
            kind: c.kind,
            reason: c.reason,
            title: c.contribution.title,
            proposal: c.proposal as { action: string },
          }))}
        />
      )}

      {tasks.length === 0 ? (
        <EmptyState seed={17} title={t('emptyTitle')} body={t('empty')} />
      ) : (
        COLUMNS.filter((c) => tasks.some((x) => x.state === c)).map((col) => (
          <section key={col} aria-labelledby={`col-${col}`} className="space-y-2">
            <h3 id={`col-${col}`} className="font-semibold">
              {t(`states.${col}`)}{' '}
              <span className="text-muted-foreground">({tasks.filter((x) => x.state === col).length})</span>
            </h3>
            <ul className="space-y-2">
              {tasks
                .filter((x) => x.state === col)
                .map((task) => {
                  const g = (task.guidance ?? {}) as Guidance;
                  return (
                    <li key={task.id} className="rounded-lg border p-3 text-sm">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-1">
                          <h4 className="font-medium">{task.title}</h4>
                          <div className="flex flex-wrap gap-1">
                            {task.source === 'AI' && (
                              <Badge className="bg-muted font-medium">{t('aiSuggested')}</Badge>
                            )}
                            <Badge variant="outline">{t(`priorities.${task.priority}`)}</Badge>
                            {[...new Set(task.indicators.map((i) => indicatorName(i.ruleId)))].map((name) => (
                              <Badge key={name} variant="outline">
                                {name}
                              </Badge>
                            ))}
                            {task.skills.map((s) => (
                              <Badge key={s} variant="outline">
                                {s}
                              </Badge>
                            ))}
                            {task.complexity && (
                              <Badge variant="outline">{t('complexity', { n: task.complexity })}</Badge>
                            )}
                          </div>
                        </div>
                        <div className="flex flex-col items-end gap-1">
                          {canManage && task.state === 'IN_REVIEW' && <AcceptWork taskId={task.id} />}
                          {canManage && (
                            <TaskActions taskId={task.id} taskTitle={task.title} state={task.state} />
                          )}
                          {task.githubIssueNumber &&
                          task.githubIssueRepositoryId &&
                          repoById.get(task.githubIssueRepositoryId) ? (
                            <a
                              className="text-xs underline"
                              href={`https://github.com/${repoById.get(task.githubIssueRepositoryId)}/issues/${task.githubIssueNumber}`}
                              target="_blank"
                              rel="noreferrer"
                            >
                              {t('issue', { n: task.githubIssueNumber })}
                            </a>
                          ) : (
                            canManage &&
                            publishing.enabled &&
                            ['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'IN_REVIEW', 'CHANGES_REQUESTED'].includes(
                              task.state,
                            ) && <PublishIssue taskId={task.id} />
                          )}
                        </div>
                      </div>
                      {canManage && (byTask.get(task.id)?.length ?? 0) > 0 && (
                        <Requests
                          items={byTask.get(task.id)!.map((a) => ({
                            id: a.id,
                            status: a.status,
                            message: a.message,
                            who: a.person.name ?? (a.person.handle ? `@${a.person.handle}` : t('someone')),
                            handle: a.person.handle,
                            submissionUrl: a.submissionUrl,
                          }))}
                        />
                      )}
                      {(task.description || g.proposedChange) && (
                        <details className="mt-2">
                          <summary className="cursor-pointer text-muted-foreground">{t('guidance')}</summary>
                          <div className="mt-2 space-y-2">
                            {task.description && <p className="whitespace-pre-wrap">{task.description}</p>}
                            {g.why && (
                              <p>
                                <span className="font-medium">{t('why')}</span> {g.why}{' '}
                                {g.requirementRef && (
                                  <a
                                    href={g.requirementRef}
                                    className="underline"
                                    target="_blank"
                                    rel="noreferrer"
                                  >
                                    {t('requirement')}
                                  </a>
                                )}
                              </p>
                            )}
                            {g.proposedChange && (
                              <p>
                                <span className="font-medium">{t('proposedChange')}</span> {g.proposedChange}
                              </p>
                            )}
                            {!!g.affectedFiles?.length && (
                              <p>
                                <span className="font-medium">{t('affectedFiles')}</span>{' '}
                                <span className="font-mono text-xs">{g.affectedFiles.join(', ')}</span>
                              </p>
                            )}
                            {!!g.acceptanceCriteria?.length && (
                              <div>
                                <p className="font-medium">{t('acceptanceCriteria')}</p>
                                <ul className="list-disc pl-5">
                                  {g.acceptanceCriteria.map((c) => (
                                    <li key={c}>{c}</li>
                                  ))}
                                </ul>
                              </div>
                            )}
                            {!!g.evidenceNeeded?.length && (
                              <div>
                                <p className="font-medium">{t('evidenceNeeded')}</p>
                                <ul className="list-disc pl-5">
                                  {g.evidenceNeeded.map((c) => (
                                    <li key={c}>{c}</li>
                                  ))}
                                </ul>
                              </div>
                            )}
                            <p className="text-xs text-muted-foreground">{t('acceptNote')}</p>
                          </div>
                        </details>
                      )}
                    </li>
                  );
                })}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
