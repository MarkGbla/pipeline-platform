import { getFormatter, getTranslations } from 'next-intl/server';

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
      <p className="text-sm">{t('active', { n: feed.activeContributors, days: feed.windowDays })}</p>
      {feed.items.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('empty')}</p>
      ) : (
        <ol className="space-y-1 text-sm">
          {feed.items.map((i) => (
            <li key={`${i.kind}:${i.id}`}>
              <time className="text-muted-foreground" dateTime={new Date(i.at).toISOString()}>
                {format.dateTime(new Date(i.at), { dateStyle: 'medium' })}
              </time>{' '}
              {t(`kind.${i.kind}`, { text: i.text, detail: i.detail ?? '', who: i.who ?? t('someone') })}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
