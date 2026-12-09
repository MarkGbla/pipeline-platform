import {
  ArrowUpRight,
  BadgeCheck,
  Bot,
  Building2,
  ClipboardCheck,
  Flag,
  LayoutGrid,
  LogOut,
  ScrollText,
  ServerCog,
  ShieldCheck,
  UsersRound,
} from 'lucide-react';
import { notFound, redirect } from 'next/navigation';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages, getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { Wordmark } from '@/components/brand/wordmark';
import { JumpMenu } from '@/components/jump-menu';
import { ADMIN_NAMESPACES, pickClientMessages } from '@/i18n/client-namespaces';
import { SideNav } from '@/components/side-nav';
import { currentActor } from '@/server/actor';
import { signOut } from '@/server/auth';
import { getContainer } from '@/server/container';
import { MobileNav } from './chrome';
import { PRIVATE } from '@/lib/seo';

export const metadata = PRIVATE;

export const dynamic = 'force-dynamic';

/**
 * The admin console's own shell: sidebar, top bar with section jump and account. Only platform admins and
 * moderators get past it; everyone else gets a 404. Services still enforce RBAC and step-up per action.
 */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const actor = await currentActor();
  if (actor.kind !== 'user') redirect('/admin/signin');
  if (actor.platformRoles.length === 0) notFound();
  const t = await getTranslations('AdminShell');
  const me = await getContainer().services.identity.getMe(actor);
  const name = me.name?.trim() || t(`role.${actor.platformRoles[0]!}`);
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');
  const site = process.env.APP_URL ?? '/';

  const groups = [
    { items: [{ href: '/admin', label: t('dashboard'), icon: <LayoutGrid aria-hidden />, exact: true }] },
    {
      title: t('groupReview'),
      items: [
        { href: '/admin/admissions', label: t('admissions'), icon: <ClipboardCheck aria-hidden /> },
        { href: '/admin/verifications', label: t('verifications'), icon: <Building2 aria-hidden /> },
        { href: '/admin/owners', label: t('owners'), icon: <UsersRound aria-hidden /> },
        { href: '/admin/recognition', label: t('recognition'), icon: <BadgeCheck aria-hidden /> },
      ],
    },
    {
      title: t('groupSafety'),
      items: [
        { href: '/admin/moderation', label: t('moderation'), icon: <Flag aria-hidden /> },
        { href: '/admin/privacy', label: t('privacy'), icon: <ShieldCheck aria-hidden /> },
      ],
    },
    {
      title: t('groupOps'),
      items: [
        { href: '/admin/agents', label: t('agents'), icon: <Bot aria-hidden /> },
        { href: '/admin/jobs', label: t('jobs'), icon: <ServerCog aria-hidden /> },
        { href: '/admin/audit', label: t('audit'), icon: <ScrollText aria-hidden /> },
      ],
    },
  ];
  const nav = (
    <nav aria-label={t('nav')}>
      <SideNav groups={groups} />
    </nav>
  );
  const siteLink = (
    <a
      href={site}
      className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
    >
      <ArrowUpRight aria-hidden className="size-4" />
      {t('site')}
    </a>
  );

  return (
    // The console's client components need its own messages too; the rest of the site never downloads them.
    <NextIntlClientProvider messages={pickClientMessages(await getMessages(), ADMIN_NAMESPACES)}>
      <div className="min-h-dvh lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]">
        <aside className="sticky top-0 hidden h-dvh flex-col border-r border-sidebar-border bg-surface lg:flex">
          <div className="flex h-16 shrink-0 items-center gap-2.5 px-6">
            <Wordmark className="h-3.5 w-auto text-primary" />
            <span className="text-sm text-muted-foreground">{t('console')}</span>
          </div>
          <div className="flex-1 overflow-y-auto px-3 py-4">{nav}</div>
          <div className="border-t border-sidebar-border p-3">{siteLink}</div>
        </aside>

        <div className="flex min-h-dvh min-w-0 flex-col">
          <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border bg-background/90 px-4 backdrop-blur-md sm:px-6 lg:px-8">
            <MobileNav label={t('menu')}>
              {nav}
              <div className="mt-4 border-t border-sidebar-border pt-3">{siteLink}</div>
            </MobileNav>
            <Wordmark className="h-3 w-auto shrink-0 text-primary lg:hidden max-sm:hidden" />
            <div className="min-w-0 flex-1">
              <JumpMenu
                items={groups.flatMap((g) =>
                  g.items.map((i) => ({ ...i, icon: undefined, group: g.title ?? '' })),
                )}
                labels={{
                  jump: t('jump'),
                  placeholder: t('jumpPlaceholder'),
                  empty: t('jumpEmpty'),
                  close: t('jumpClose'),
                }}
              />
            </div>
            <div className="flex items-center gap-3">
              <span
                aria-hidden
                className="inline-flex size-9 items-center justify-center rounded-full bg-violet/15 text-xs font-medium text-violet"
              >
                {initials}
              </span>
              <span className="hidden leading-tight md:block">
                <span className="block text-sm">{name}</span>
                <span className="block text-xs text-muted-foreground">
                  {actor.platformRoles.map((r) => t(`role.${r}`)).join(', ')}
                </span>
              </span>
              <form
                action={async () => {
                  'use server';
                  await signOut({ redirectTo: '/admin/signin' });
                }}
              >
                <button
                  type="submit"
                  aria-label={t('signOut')}
                  title={t('signOut')}
                  className="inline-flex size-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                >
                  <LogOut aria-hidden className="size-4" />
                </button>
              </form>
            </div>
          </header>
          <div id="main" className="flex-1 px-4 py-8 sm:px-6 lg:px-10 lg:py-10">
            <div className="mx-auto max-w-[88rem]">{children}</div>
          </div>
        </div>
      </div>
    </NextIntlClientProvider>
  );
}
