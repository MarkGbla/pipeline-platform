import { Menu } from 'lucide-react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { currentActor } from '@/server/actor';
import { getContainer } from '@/server/container';
import { Wordmark } from './brand/wordmark';
import { NavLinks } from './nav-links';
import { buttonVariants } from './ui/button';

export async function SiteHeader() {
  const t = await getTranslations('Nav');
  const actor = await currentActor();
  const signedIn = actor.kind === 'user';
  const unread = signedIn ? await getContainer().services.notifications.unreadCount(actor) : 0;
  const main = [
    { href: '/explore', label: t('explore') },
    { href: '/tasks', label: t('tasks') },
    { href: '/tour', label: t('tour') },
    { href: '/about', label: t('about') },
  ];
  const badge = unread > 0 && (
    <span
      className="ml-1.5 rounded-full bg-primary px-1.5 py-px text-[11px] font-semibold text-primary-foreground"
      data-num
    >
      {unread > 99 ? '99+' : unread}
      <span className="sr-only"> {t('unread')}</span>
    </span>
  );
  const account = signedIn ? (
    <>
      <Link
        href="/inbox"
        className="flex items-center rounded-md px-3 py-2 text-sm text-muted-foreground hover:text-foreground"
      >
        {t('inbox')}
        {badge}
      </Link>
      {actor.platformRoles.length > 0 && (
        <Link
          href="/admin/admissions"
          className="rounded-md px-3 py-2 text-sm text-muted-foreground hover:text-foreground"
        >
          {t('admin')}
        </Link>
      )}
      <Link
        href="/account"
        className="rounded-md px-3 py-2 text-sm text-muted-foreground hover:text-foreground"
      >
        {t('account')}
      </Link>
      <Link href="/workspace" className={buttonVariants({ size: 'lg' })}>
        {t('workspace')}
      </Link>
    </>
  ) : (
    <>
      <Link
        href="/signin"
        className="rounded-md px-3 py-2 text-sm text-muted-foreground hover:text-foreground"
      >
        {t('signIn')}
      </Link>
      <Link href="/workspace/projects/new" className={buttonVariants({ size: 'lg' })}>
        {t('register')}
      </Link>
    </>
  );
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-black/85 backdrop-blur-md">
      <nav aria-label={t('main')} className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-5 sm:px-8">
        <Link href="/" className="shrink-0 text-primary transition-opacity hover:opacity-80">
          <Wordmark className="h-[15px] w-auto" />
        </Link>
        <div className="hidden md:block">
          <NavLinks items={main} />
        </div>
        <div className="ml-auto hidden items-center gap-1 md:flex">{account}</div>
        {/* Small screens: a disclosure that works without JavaScript. */}
        <details className="group relative ml-auto md:hidden">
          <summary className="flex size-10 cursor-pointer list-none items-center justify-center rounded-md border border-border [&::-webkit-details-marker]:hidden">
            <Menu aria-hidden className="size-5" />
            <span className="sr-only">{t('menu')}</span>
            {unread > 0 && (
              <span aria-hidden className="absolute top-1.5 right-1.5 size-2 rounded-full bg-primary" />
            )}
          </summary>
          <div className="absolute right-0 mt-2 flex w-60 flex-col gap-1 rounded-xl border border-border bg-popover p-2 shadow-[0_24px_48px_-12px_rgb(0_0_0/0.8)]">
            {main.map((i) => (
              <Link key={i.href} href={i.href} className="rounded-md px-3 py-2 text-sm hover:bg-accent">
                {i.label}
              </Link>
            ))}
            <hr className="my-1 border-border" />
            {account}
          </div>
        </details>
      </nav>
    </header>
  );
}
