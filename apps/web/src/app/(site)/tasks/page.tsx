import { OpenTasksQuery } from '@pipeline/contracts';
import { CURRENT_STANDARD } from '@pipeline/dpg-standard';
import { ANONYMOUS } from '@pipeline/domain';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { currentActor } from '@/server/actor';
import { getContainer } from '@/server/container';
import { Sparkles } from 'lucide-react';
import { Reveal } from '@/components/motion';
import { Button } from '@/components/ui/button';
import { RequestTask } from './request';
import { PipeMosaic } from '@/components/brand/pipe-mosaic';
import { EmptyState } from '@/components/empty-state';
import { staticMeta } from '@/lib/seo';

export const generateMetadata = () => staticMeta('tasks', '/tasks');

export const dynamic = 'force-dynamic';

type Card = Awaited<ReturnType<ReturnType<typeof getContainer>['services']['discovery']['list']>>[number];

function TaskCard({
  task,
  signedIn,
  why,
  aiWhy,
  t,
  featured = false,
}: {
  task: Card;
  signedIn: boolean;
  why?: string | null;
  aiWhy?: string | null;
  t: (k: string, v?: Record<string, string | number>) => string;
  featured?: boolean;
}) {
  const chip = 'rounded-md border border-border px-2 py-0.5 text-xs text-muted-foreground';
  return (
    <article
      className={`flex h-full flex-col gap-3 rounded-2xl border p-5 transition-colors duration-300 ${featured ? 'border-violet/30 bg-violet/[0.06] hover:border-violet/50' : 'border-border bg-card hover:border-[#3a3a3a]'}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-medium">
            <Link href={`/tasks/${task.id}`} className="hover:text-primary hover:underline">
              {task.title}
            </Link>
          </h3>
          <Link
            href={`/projects/${task.project.slug}`}
            className="text-sm text-muted-foreground hover:text-foreground"
          >
            {task.project.name}
          </Link>
        </div>
        {signedIn ? (
          <RequestTask taskId={task.id} />
        ) : (
          <Link
            href={`/signin?callbackUrl=/tasks`}
            className="text-sm font-medium text-primary hover:underline"
          >
            {t('signInToHelp')}
          </Link>
        )}
      </div>
      {aiWhy && (
        <p className="text-sm">
          <span className="mr-1.5 inline-flex items-center gap-1 rounded-md border border-violet/40 px-1.5 py-px text-[11px] font-medium text-violet">
            <Sparkles aria-hidden className="size-3" />
            {t('aiLabel')}
          </span>
          {aiWhy}
        </p>
      )}
      {why && <p className={aiWhy ? 'text-xs text-muted-foreground' : 'text-sm'}>{why}</p>}
      {task.description && (
        <p className="line-clamp-3 text-sm whitespace-pre-wrap text-muted-foreground">{task.description}</p>
      )}
      <ul className="mt-auto flex flex-wrap gap-1.5 pt-1">
        {task.indicators.map((i) => (
          <li key={i.ruleId} className="rounded-md border border-primary/30 px-2 py-0.5 text-xs text-primary">
            {t('indicator', { n: i.indicator })}
          </li>
        ))}
        {task.skills.map((s) => (
          <li key={s} className={chip}>
            {s}
          </li>
        ))}
        {task.complexity && <li className={chip}>{t('size', { n: task.complexity })}</li>}
      </ul>
    </article>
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
    <main>
      <header className="border-b border-border">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-5 pt-14 pb-10 sm:px-8 sm:pt-20 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
          <div>
            <h1 className="animate-rise text-4xl font-medium tracking-[-0.03em] sm:text-6xl">{t('title')}</h1>
            <p className="mt-4 max-w-[60ch] animate-rise text-lg text-muted-foreground [animation-delay:60ms]">
              {t('lead')}
            </p>
            <form
              role="search"
              aria-label={t('filters')}
              className="mt-10 flex animate-rise flex-wrap items-end gap-3 [animation-delay:120ms]"
            >
              {(
                [
                  ['skill', t('skill'), q.skill, skills.map((k) => [k.slug, k.name])],
                  ['sdg', t('sdg'), q.sdg, sdgs.map((g) => [g.id, `${g.id}. ${g.title}`])],
                  [
                    'indicator',
                    t('indicatorFilter'),
                    q.indicator,
                    CURRENT_STANDARD.indicators.map((i) => [i.id, `${i.id}. ${i.name}`]),
                  ],
                ] as const
              ).map(([name, label, value, options]) => (
                <label key={name} className="flex flex-col gap-1.5 text-xs text-muted-foreground">
                  {label}
                  <select name={name} defaultValue={value ?? ''} className="field max-w-64">
                    <option value="">{t('any')}</option>
                    {options.map(([v, l]) => (
                      <option key={v} value={v}>
                        {l}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
              <Button type="submit" size="lg">
                {t('apply')}
              </Button>
            </form>
          </div>
          <PipeMosaic
            seed={8}
            mood="happy"
            cols={8}
            rows={6}
            className="hidden w-full animate-rise [animation-delay:120ms] lg:block"
          />
        </div>
      </header>

      <div className="mx-auto max-w-7xl space-y-14 px-5 py-10 sm:px-8">
        {recommended.length > 0 && (
          <section aria-labelledby="rec-h" className="space-y-4">
            <h2 id="rec-h" className="text-xl font-medium">
              {t('recommended')}
            </h2>
            <ul className="grid gap-4 md:grid-cols-2">
              {recommended.map((m) => (
                <li key={m.task.id}>
                  <TaskCard
                    task={m.task}
                    signedIn
                    why={m.explanation}
                    aiWhy={m.aiExplanation}
                    t={t}
                    featured
                  />
                </li>
              ))}
            </ul>
          </section>
        )}
        {signedIn && recommended.length === 0 && (
          <p className="rounded-2xl border border-violet/30 bg-violet/[0.06] p-5 text-sm">
            <Link href="/workspace/profile" className="font-medium text-violet hover:underline">
              {t('addProfile')}
            </Link>
          </p>
        )}

        <section aria-labelledby="all-h" className="space-y-4">
          <h2 id="all-h" className="text-xl font-medium">
            {t('all', { n: tasks.length })}
          </h2>
          {tasks.length === 0 ? (
            <EmptyState
              seed={5}
              mood="concerned"
              title={t('empty')}
              body={t('emptyBody')}
              action={
                <Link href="/tasks" className="text-sm text-primary underline underline-offset-4">
                  {t('clearFilters')}
                </Link>
              }
            />
          ) : (
            <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {tasks.map((task, i) => (
                <Reveal as="li" key={task.id} delay={(i % 3) * 0.05}>
                  <TaskCard task={task} signedIn={signedIn} t={t} />
                </Reveal>
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
  );
}
