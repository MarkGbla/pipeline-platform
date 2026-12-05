import { OpenTasksQuery } from '@pipeline/contracts';
import { CURRENT_STANDARD } from '@pipeline/dpg-standard';
import { ANONYMOUS } from '@pipeline/domain';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { currentActor } from '@/server/actor';
import { getContainer } from '@/server/container';
import { RequestTask } from './request';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Open tasks · Pipeline' };

type Card = Awaited<ReturnType<ReturnType<typeof getContainer>['services']['discovery']['list']>>[number];

function TaskCard({
  task,
  signedIn,
  why,
  aiWhy,
  t,
}: {
  task: Card;
  signedIn: boolean;
  why?: string | null;
  aiWhy?: string | null;
  t: (k: string, v?: Record<string, string | number>) => string;
}) {
  return (
    <li className="space-y-2 rounded-lg border p-4 text-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-medium">{task.title}</p>
          <Link href={`/projects/${task.project.slug}`} className="text-muted-foreground hover:underline">
            {task.project.name}
          </Link>
        </div>
        {signedIn ? (
          <RequestTask taskId={task.id} />
        ) : (
          <Link href={`/signin?callbackUrl=/tasks`} className="text-sm font-medium underline">
            {t('signInToHelp')}
          </Link>
        )}
      </div>
      {aiWhy && (
        <p className="text-xs">
          <span className="mr-1 rounded border px-1 text-[10px] font-medium uppercase">{t('aiLabel')}</span>
          {aiWhy}
        </p>
      )}
      {why && <p className={aiWhy ? 'text-xs text-muted-foreground' : 'text-xs'}>{why}</p>}
      <p className="line-clamp-3 whitespace-pre-wrap text-muted-foreground">{task.description}</p>
      <div className="flex flex-wrap gap-1 text-xs">
        {task.skills.map((s) => (
          <span key={s} className="rounded border px-1.5 py-0.5">
            {s}
          </span>
        ))}
        {task.complexity && (
          <span className="rounded border px-1.5 py-0.5">{t('size', { n: task.complexity })}</span>
        )}
        {task.indicators.map((i) => (
          <span key={i.ruleId} className="rounded border px-1.5 py-0.5">
            {t('indicator', { n: i.indicator })}
          </span>
        ))}
      </div>
    </li>
  );
}

export default async function TasksPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const parsed = OpenTasksQuery.safeParse(await searchParams);
  const q = parsed.success ? parsed.data : {};
  const t = await getTranslations('Tasks');
  const actor = await currentActor();
  const s = getContainer().services;
  const [tasks, skills, sdgs, recommended] = await Promise.all([
    s.discovery.list({ ...q, projectSlug: q.project }),
    s.contributors.listSkills(),
    s.sdgs.list(ANONYMOUS),
    s.discovery.recommended(actor, 5),
    // Community Agent explanations refresh in the background, at most daily; the plain reasons show meanwhile.
    s.discovery.requestExplanations(actor),
  ]);
  const signedIn = actor.kind === 'user';
  return (
    <main id="main" className="mx-auto max-w-5xl space-y-8 px-6 py-10">
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold">{t('title')}</h1>
        <p className="text-muted-foreground">{t('lead')}</p>
      </header>

      {recommended.length > 0 && (
        <section aria-labelledby="rec-h" className="space-y-3">
          <h2 id="rec-h" className="text-lg font-semibold">
            {t('recommended')}
          </h2>
          <ul className="grid gap-3 md:grid-cols-2">
            {recommended.map((m) => (
              <TaskCard
                key={m.task.id}
                task={m.task}
                signedIn
                why={m.explanation}
                aiWhy={m.aiExplanation}
                t={t}
              />
            ))}
          </ul>
        </section>
      )}
      {signedIn && recommended.length === 0 && (
        <p className="text-sm">
          <Link href="/workspace/profile" className="underline">
            {t('addProfile')}
          </Link>
        </p>
      )}

      <form role="search" aria-label={t('filters')} className="flex flex-wrap items-end gap-3 text-sm">
        <label className="flex flex-col gap-1">
          {t('skill')}
          <select
            name="skill"
            defaultValue={q.skill ?? ''}
            className="rounded-md border bg-background px-2 py-1"
          >
            <option value="">{t('any')}</option>
            {skills.map((k) => (
              <option key={k.slug} value={k.slug}>
                {k.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          {t('sdg')}
          <select name="sdg" defaultValue={q.sdg ?? ''} className="rounded-md border bg-background px-2 py-1">
            <option value="">{t('any')}</option>
            {sdgs.map((g) => (
              <option key={g.id} value={g.id}>
                {g.id}. {g.title}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          {t('indicatorFilter')}
          <select
            name="indicator"
            defaultValue={q.indicator ?? ''}
            className="rounded-md border bg-background px-2 py-1"
          >
            <option value="">{t('any')}</option>
            {CURRENT_STANDARD.indicators.map((i) => (
              <option key={i.id} value={i.id}>
                {i.id}. {i.name}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="rounded-md border px-3 py-1 font-medium hover:bg-muted">
          {t('apply')}
        </button>
      </form>

      <section aria-labelledby="all-h" className="space-y-3">
        <h2 id="all-h" className="text-lg font-semibold">
          {t('all', { n: tasks.length })}
        </h2>
        {tasks.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('empty')}</p>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {tasks.map((task) => (
              <TaskCard key={task.id} task={task} signedIn={signedIn} t={t} />
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
