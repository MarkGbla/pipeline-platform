import { ClipboardCheck, GitCommitHorizontal, ListTodo } from 'lucide-react';
import { getFormatter, getTranslations } from 'next-intl/server';
import { EmptyState } from '@/components/empty-state';

const ICON = { task: ListTodo, assessment: ClipboardCheck, contribution: GitCommitHorizontal } as const;

type Item = {
  id: string;
  at: Date;
  kind: 'task' | 'assessment' | 'contribution';
  text: string;
  detail?: string;
  who?: string | null;
};

/** Shared by the team and public project pages. */
export async function ActivityFeed({
  feed,
}: {
  feed: { items: Item[]; activeContributors: number; windowDays: number };
}) {
  const t = await getTranslations('Activity');
  const format = await getFormatter();
  return (
    <section aria-labelledby="activity-h" className="space-y-3">
      <h2 id="activity-h" className="text-lg font-semibold">
        {t('title')}
      </h2>
      <p className="max-w-[70ch] text-sm text-muted-foreground">
        {t('active', { n: feed.activeContributors, days: feed.windowDays })}
      </p>
      {feed.items.length === 0 ? (
        <EmptyState size="sm" seed={41} title={t('empty')} />
      ) : (
        <ol className="relative space-y-4 pt-2 text-sm before:absolute before:top-4 before:bottom-2 before:left-[13px] before:w-px before:bg-border">
          {feed.items.map((i) => {
            const Icon = ICON[i.kind];
            return (
              <li key={`${i.kind}:${i.id}`} className="relative flex gap-3">
                <span className="z-10 flex size-7 shrink-0 items-center justify-center rounded-full border border-border bg-card">
                  <Icon aria-hidden className="size-3.5 text-muted-foreground" />
                </span>
                <div className="min-w-0 pt-1">
                  <p>
                    {t(`kind.${i.kind}`, {
                      text: i.text,
                      detail: i.detail ?? '',
                      who: i.who ?? t('someone'),
                    })}
                  </p>
                  <time className="text-xs text-muted-foreground" dateTime={new Date(i.at).toISOString()}>
                    {format.dateTime(new Date(i.at), { dateStyle: 'medium' })}
                  </time>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
