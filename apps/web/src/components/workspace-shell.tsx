import { ArrowSquareOutIcon } from '@phosphor-icons/react/dist/ssr/ArrowSquareOut';
import { BellIcon } from '@phosphor-icons/react/dist/ssr/Bell';
import { BuildingsIcon } from '@phosphor-icons/react/dist/ssr/Buildings';
import { CompassIcon } from '@phosphor-icons/react/dist/ssr/Compass';
import { FolderSimpleIcon } from '@phosphor-icons/react/dist/ssr/FolderSimple';
import { GearSixIcon } from '@phosphor-icons/react/dist/ssr/GearSix';
import { InfoIcon } from '@phosphor-icons/react/dist/ssr/Info';
import { ListChecksIcon } from '@phosphor-icons/react/dist/ssr/ListChecks';
import { PlusIcon } from '@phosphor-icons/react/dist/ssr/Plus';
import { SquaresFourIcon } from '@phosphor-icons/react/dist/ssr/SquaresFour';
import { TrayIcon } from '@phosphor-icons/react/dist/ssr/Tray';
import { UserCircleIcon } from '@phosphor-icons/react/dist/ssr/UserCircle';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { Avatar } from '@/components/avatar';
import { PipelineBrand } from '@/components/brand/pipeline-brand';
import { JumpMenu } from '@/components/jump-menu';
import { SideNav } from '@/components/side-nav';
import { WorkspaceFrame } from '@/components/workspace-frame';
import { WorkspaceTabs } from '@/components/workspace-tabs';
import { requireUser } from '@/server/actor';
import { getContainer } from '@/server/container';

export async function WorkspaceShell({
  children,
  from = '/workspace',
}: {
  children: ReactNode;
  from?: string;
}) {
  const actor = await requireUser(from);
  const s = getContainer().services;
  const [t, tn, projects, orgs, me, unread] = await Promise.all([
    getTranslations('Workspace'),
    getTranslations('Nav'),
    s.projects.listMine(actor),
    s.organizations.listMine(actor),
    s.identity.getMe(actor),
    s.notifications.unreadCount(actor),
  ]);

  const profile = {
    href: '/workspace/profile',
    label: t('profile'),
    icon: <UserCircleIcon weight="duotone" aria-hidden />,
  };
  const groups = [
    {
      title: t('nav'),
      items: [
        {
          href: '/workspace',
          label: t('overview'),
          icon: <SquaresFourIcon weight="duotone" aria-hidden />,
          exact: true,
        },
        { href: '/inbox', label: tn('inbox'), icon: <TrayIcon weight="duotone" aria-hidden /> },
      ],
    },
    {
      title: t('discoverGroup'),
      items: [
        { href: '/explore', label: tn('explore'), icon: <CompassIcon weight="duotone" aria-hidden /> },
        { href: '/tasks', label: tn('tasks'), icon: <ListChecksIcon weight="duotone" aria-hidden /> },
        { href: '/about', label: tn('about'), icon: <InfoIcon weight="duotone" aria-hidden /> },
      ],
    },
    {
      title: t('projects'),
      items: [
        ...projects.map((p) => ({
          href: `/workspace/projects/${p.id}`,
          label: p.name,
          icon: <FolderSimpleIcon weight="duotone" aria-hidden />,
        })),
        {
          href: '/workspace/projects/new',
          label: t('newProject'),
          icon: <PlusIcon weight="bold" aria-hidden />,
        },
      ],
    },
    ...(orgs.length
      ? [
          {
            title: t('orgs'),
            items: orgs.map(({ org }) => ({
              href: `/workspace/orgs/${org.id}`,
              label: org.name,
              icon: <BuildingsIcon weight="duotone" aria-hidden />,
            })),
          },
        ]
      : []),
    {
      title: t('accountGroup'),
      items: [
        {
          href: '/account',
          label: t('settings'),
          icon: <GearSixIcon weight="duotone" aria-hidden />,
          exact: true,
        },
        {
          href: '/account/notifications',
          label: t('notifications'),
          icon: <BellIcon weight="duotone" aria-hidden />,
        },
      ],
    },
  ];
  const sidebar = <SideNav groups={groups} variant="workspace" />;
  const publicLink = (
    <Link
      href="/"
      title={t('publicSite')}
      className="flex min-h-10 items-center gap-2.5 rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-accent hover:text-foreground group-data-[collapsed=true]/sidebar:justify-center group-data-[collapsed=true]/sidebar:px-0"
    >
      <ArrowSquareOutIcon aria-hidden className="size-4 shrink-0" />
      <span className="group-data-[collapsed=true]/sidebar:sr-only">{t('publicSite')}</span>
    </Link>
  );
  const count = unread > 99 ? '99+' : String(unread);

  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-[#111113] [--border:#2a2a2e] [--card:#17171a] [--surface:#111113] [--accent:#232329] [--workspace-tab-space:calc(4.25rem+env(safe-area-inset-bottom,0px))] pb-(--workspace-tab-space) lg:[--workspace-tab-space:0px]">
      <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-3 border-b border-border bg-surface px-4 sm:gap-5 sm:px-6 lg:pl-5">
        <Link href="/workspace" className="flex min-h-11 min-w-11 shrink-0 items-center gap-2 lg:w-[13.75rem]">
          <PipelineBrand />
        </Link>
        <div data-workspace-tour="search" className="min-w-0 flex-1">
          <JumpMenu
            items={[
              ...groups.flatMap((group) =>
                group.items.map(({ href, label }) => ({ href, label, group: group.title })),
              ),
              { href: profile.href, label: profile.label, group: t('accountGroup') },
            ]}
            labels={{
              jump: t('jump'),
              placeholder: t('jumpPlaceholder'),
              empty: t('jumpEmpty'),
              close: t('jumpClose'),
            }}
            shortcut="Ctrl / ⌘ K"
          />
        </div>
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <Link
            href="/inbox"
            data-workspace-tour="inbox"
            aria-label={unread > 0 ? `${tn('inbox')}, ${count} ${tn('unread')}` : tn('inbox')}
            title={tn('inbox')}
            className="relative grid size-10 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <TrayIcon weight="duotone" aria-hidden className="size-5" />
            {unread > 0 && (
              <span
                aria-hidden
                className="absolute top-0 right-0 rounded-full bg-primary px-1.5 text-xs font-semibold text-primary-foreground"
              >
                {count}
              </span>
            )}
          </Link>
          <Link
            href={profile.href}
            data-workspace-tour="profile"
            title={profile.label}
            className="flex min-h-10 items-center gap-2 rounded-md border border-border bg-card px-2 text-sm hover:bg-accent sm:px-3"
          >
            <Avatar size={28} src={me.image} />
            <span className="max-[360px]:sr-only">{profile.label}</span>
          </Link>
        </div>
      </header>

      <WorkspaceTabs
        key={actor.userId}
        userId={actor.userId}
        items={[...groups.flatMap((group) => group.items), profile]}
        publicLink={publicLink}
      >
        <WorkspaceFrame
          sidebar={sidebar}
          siteLink={publicLink}
          labels={{ navigation: t('nav'), collapse: t('collapseSidebar'), expand: t('expandSidebar') }}
        >
          <div
            id="main"
            tabIndex={-1}
            className="min-w-0 flex-1 scroll-mt-16 rounded-t-xl border border-border bg-[#101012] px-4 py-7 sm:px-8 sm:py-9 lg:m-2 lg:ml-0 lg:rounded-xl lg:px-10"
          >
            <div className="mx-auto max-w-[76rem]">{children}</div>
          </div>
        </WorkspaceFrame>
      </WorkspaceTabs>
    </div>
  );
}
