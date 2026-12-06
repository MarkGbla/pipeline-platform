import { CURRENT_STANDARD } from '@pipeline/dpg-standard';
import { DomainError } from '@pipeline/domain';
import { ArrowUpRight, ChevronRight, GitPullRequest, Sparkles } from 'lucide-react';
import type { Metadata } from 'next';
import { pageMeta } from '@/lib/seo';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getFormatter, getTranslations } from 'next-intl/server';
import { cache } from 'react';
import { currentActor } from '@/server/actor';
import { getContainer } from '@/server/container';
import { RequestTask } from '../request';

export const dynamic = 'force-dynamic';

const load = cache(async (id: string) => {
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  try {
    return await getContainer().services.discovery.detail(id);
  } catch (e) {
    if (e instanceof DomainError && e.code === 'task.not_found') notFound();
    throw e;
  }
});

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const task = await load(id);
  return pageMeta(`/tasks/${id}`, `${task.title} · ${task.project.name}`, task.description.slice(0, 160));
}

/** One task in full: why it matters, what to change, how it will be checked, and where it lives on GitHub. */
export default async function TaskPage({ params }: { params: Promise<{ id: string }> }) {
  const task = await load((await params).id);
  const [t, td, actor, format] = await Promise.all([
    getTranslations('Tasks'),
    getTranslations('Tasks.detail'),
    currentActor(),
    getFormatter(),
  ]);
  const g = task.guidance;
  const name = (id: string) => CURRENT_STANDARD.indicators.find((i) => i.id === id)?.name ?? id;
  const card = 'rounded-2xl border border-border bg-card p-6';
  const chip = 'rounded-md border border-border px-2 py-0.5 text-xs text-muted-foreground';
  const list = (items: string[], mono = false) => (
    <ul className={`mt-3 space-y-1.5 text-sm ${mono ? 'font-mono text-[13px]' : ''}`}>
      {items.map((x) => (
        <li key={x} className="flex gap-2">
          <span aria-hidden className="text-muted-foreground">
            –
          </span>
          <span className="min-w-0 break-words">{x}</span>
        </li>
      ))}
    </ul>
  );
  return (
    <main className="mx-auto max-w-7xl px-5 py-10 sm:px-8 sm:py-14">
      <nav aria-label={td('breadcrumb')} className="text-sm text-muted-foreground">
        <Link href="/tasks" className="hover:text-foreground">
          {t('title')}
        </Link>
        <ChevronRight aria-hidden className="mx-1.5 inline size-3.5" />
        <Link href={`/projects/${task.project.slug}`} className="hover:text-foreground">
          {task.project.name}
        </Link>
      </nav>

      <header className="mt-8 max-w-[70ch]">
        <ul className="flex flex-wrap gap-1.5">
          {task.indicators.map((i) => (
            <li
              key={i.ruleId}
              className="rounded-md border border-primary/30 px-2 py-0.5 text-xs text-primary"
            >
              {t('indicator', { n: i.indicator })} · {name(i.indicator)}
            </li>
          ))}
          <li className={chip}>{td(`priority.${task.priority}`)}</li>
          {task.complexity && <li className={chip}>{t('size', { n: task.complexity })}</li>}
        </ul>
        <h1 className="mt-4 text-3xl font-medium tracking-[-0.02em] sm:text-5xl">{task.title}</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          {td('posted', { date: format.dateTime(task.createdAt, { dateStyle: 'medium' }) })}
        </p>
      </header>

      <div className="mt-10 grid gap-6 lg:grid-cols-[1fr_340px] lg:items-start">
        <div className="space-y-6">
          {task.description && (
            <section className={card}>
              <p className="text-[15px] leading-relaxed whitespace-pre-wrap">{task.description}</p>
              {g.aiWritten && (
                <p className="mt-4 flex items-start gap-1.5 text-xs text-muted-foreground">
                  <Sparkles aria-hidden className="mt-px size-3.5 shrink-0 text-violet" />
                  {td('aiNote')}
                </p>
              )}
            </section>
          )}
          {g.why && (
            <section className={card} aria-labelledby="why-h">
              <h2 id="why-h" className="font-medium">
                {td('why')}
              </h2>
              <p className="mt-2 text-sm whitespace-pre-wrap text-muted-foreground">{g.why}</p>
              {g.requirementRef &&
                (/^https:\/\//.test(g.requirementRef) ? (
                  <a
                    href={g.requirementRef}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                  >
                    {td('referenceLink')}
                    <ArrowUpRight aria-hidden className="size-3.5" />
                  </a>
                ) : (
                  <p className="mt-3 text-xs text-muted-foreground">
                    {td('reference', { ref: g.requirementRef })}
                  </p>
                ))}
            </section>
          )}
          {(g.proposedChange || g.affectedFiles.length > 0) && (
            <section className={card} aria-labelledby="change-h">
              <h2 id="change-h" className="font-medium">
                {td('change')}
              </h2>
              {g.proposedChange && (
                <p className="mt-2 text-sm whitespace-pre-wrap text-muted-foreground">{g.proposedChange}</p>
              )}
              {g.affectedFiles.length > 0 && (
                <>
                  <h3 className={`text-sm font-medium ${g.proposedChange ? 'mt-5' : 'mt-3'}`}>
                    {td('files')}
                  </h3>
                  {list(g.affectedFiles, true)}
                </>
              )}
            </section>
          )}
          {(g.acceptanceCriteria.length > 0 || g.evidenceNeeded.length > 0) && (
            <section className={card} aria-labelledby="done-h">
              <h2 id="done-h" className="font-medium">
                {td('done')}
              </h2>
              {g.acceptanceCriteria.length > 0 && list(g.acceptanceCriteria)}
              {g.evidenceNeeded.length > 0 && (
                <>
                  <h3 className="mt-5 text-sm font-medium">{td('evidence')}</h3>
                  {list(g.evidenceNeeded)}
                </>
              )}
            </section>
          )}
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24">
          <section className={card} aria-labelledby="help-h">
            <h2 id="help-h" className="font-medium">
              {td('help')}
            </h2>
            <div className="mt-3">
              {!task.open ? (
                <p className="text-sm text-muted-foreground">{td('notOpen')}</p>
              ) : actor.kind === 'user' ? (
                <RequestTask taskId={task.id} />
              ) : (
                <Link
                  href={`/signin?callbackUrl=/tasks/${task.id}`}
                  className="text-sm font-medium text-primary hover:underline"
                >
                  {t('signInToHelp')}
                </Link>
              )}
            </div>
            {task.skills.length > 0 && (
              <ul className="mt-4 flex flex-wrap gap-1.5" aria-label={td('skills')}>
                {task.skills.map((s) => (
                  <li key={s} className={chip}>
                    {s}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className={card} aria-labelledby="gh-h">
            <h2 id="gh-h" className="font-medium">
              {td('github')}
            </h2>
            {task.github?.issue || task.github?.pulls.length ? (
              <ul className="mt-3 space-y-2 text-sm">
                {task.github.issue && (
                  <li>
                    <a
                      href={task.github.issue.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group inline-flex items-center gap-1.5 font-medium text-primary hover:underline"
                    >
                      {td('issue', { repo: task.github.repo, n: task.github.issue.number })}
                      <ArrowUpRight aria-hidden className="size-4" />
                    </a>
                  </li>
                )}
                {task.github.pulls.map((pr) => (
                  <li key={pr.number}>
                    <a
                      href={pr.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground"
                    >
                      <GitPullRequest aria-hidden className="size-4" />
                      {td('pull', { n: pr.number })}
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">{td('noGithub')}</p>
            )}
          </section>
        </aside>
      </div>
    </main>
  );
}
