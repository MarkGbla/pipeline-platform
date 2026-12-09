import Link from 'next/link';
import { getFormatter, getTranslations } from 'next-intl/server';
import { requireUser } from '@/server/actor';
import { getContainer } from '@/server/container';
import { MarkAllRead, MarkRead } from './actions';
import { EmptyState } from '@/components/empty-state';

export default async function InboxPage() {
  const actor = await requireUser('/inbox');
  const t = await getTranslations('Inbox');
  const format = await getFormatter();
  const { items, unread } = await getContainer().services.notifications.inbox(actor);
  return (
    <main id="main" className="max-w-3xl space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-medium tracking-[-0.02em] sm:text-4xl">{t('title', { n: unread })}</h1>
        <span className="flex items-center gap-3 text-sm">
          {unread > 0 && <MarkAllRead />}
          <Link href="/account/notifications" className="underline">
            {t('preferences')}
          </Link>
        </span>
      </header>
      {items.length === 0 ? (
        <EmptyState seed={31} title={t('empty')} body={t('emptyBody')} />
      ) : (
        <ul className="divide-y rounded-md border text-sm">
          {items.map((n) => (
            <li
              key={n.id}
              className={`flex flex-wrap items-start justify-between gap-2 p-3 ${n.readAt ? '' : 'bg-muted/40'}`}
            >
              <div className="space-y-0.5">
                <Link href={n.link} className={`hover:underline ${n.readAt ? '' : 'font-semibold'}`}>
                  {!n.readAt && <span className="sr-only">{t('unread')} </span>}
                  {n.title}
                </Link>
                {n.body && <p className="text-muted-foreground">{n.body}</p>}
                <p className="text-xs text-muted-foreground">
                  {format.dateTime(n.createdAt, { dateStyle: 'medium', timeStyle: 'short' })}
                </p>
              </div>
              {!n.readAt && <MarkRead id={n.id} />}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
