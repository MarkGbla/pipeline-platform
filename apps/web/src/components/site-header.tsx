import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { currentActor } from '@/server/actor';
import { getContainer } from '@/server/container';

export async function SiteHeader() {
  const t = await getTranslations('Nav');
  const actor = await currentActor();
  const signedIn = actor.kind === 'user';
  const unread = signedIn ? await getContainer().services.notifications.unreadCount(actor) : 0;
  return (
    <header className="border-b">
      <nav aria-label={t('main')} className="mx-auto flex max-w-5xl items-center gap-5 px-6 py-3 text-sm">
        <Link href="/" className="font-semibold">
          Pipeline
        </Link>
        <Link href="/explore" className="hover:underline">
          {t('explore')}
        </Link>
        <Link href="/tasks" className="hover:underline">
          {t('tasks')}
        </Link>
        <Link href="/about" className="hover:underline">
          {t('about')}
        </Link>
        <span className="ml-auto flex gap-4">
          {signedIn ? (
            <>
              <Link href="/inbox" className="hover:underline">
                {t('inbox')}
                {unread > 0 && (
                  <span className="ml-1 rounded-full bg-foreground px-1.5 text-xs text-background">
                    {unread > 99 ? '99+' : unread}
                    <span className="sr-only"> {t('unread')}</span>
                  </span>
                )}
              </Link>
              <Link href="/workspace" className="hover:underline">
                {t('workspace')}
              </Link>
              {actor.platformRoles.length > 0 && (
                <Link href="/admin/admissions" className="hover:underline">
                  {t('admin')}
                </Link>
              )}
              <Link href="/account" className="hover:underline">
                {t('account')}
              </Link>
            </>
          ) : (
            <Link href="/signin" className="font-medium hover:underline">
              {t('signIn')}
            </Link>
          )}
        </span>
      </nav>
    </header>
  );
}
