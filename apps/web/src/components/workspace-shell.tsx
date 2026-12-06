import {
  BellRing,
  Building2,
  ChevronDown,
  FolderGit2,
  Inbox,
  LayoutGrid,
  Plus,
  Settings,
  UserRound,
} from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { MenuDisclosure } from '@/components/menu-disclosure';
import { SideNav, SideNavCurrent } from '@/components/side-nav';
import { currentActor } from '@/server/actor';
import { getContainer } from '@/server/container';

/**
 * The signed-in shell: workspace, inbox and settings share one sidebar, so moving between them never loses your
 * place. `from` is where to come back to after signing in.
 */
export async function WorkspaceShell({
  children,
  from = '/workspace',
}: {
  children: ReactNode;
  from?: string;
}) {
  const actor = await currentActor();
  if (actor.kind !== 'user') redirect(`/signin?callbackUrl=${encodeURIComponent(from)}`);
  const t = await getTranslations('Workspace');
  const tn = await getTranslations('Nav');
  const s = getContainer().services;
  const [projects, orgs] = await Promise.all([s.projects.listMine(actor), s.organizations.listMine(actor)]);
  const groups = [
    {
      items: [
        { href: '/workspace', label: t('overview'), icon: <LayoutGrid aria-hidden />, exact: true },
        { href: '/workspace/profile', label: t('profile'), icon: <UserRound aria-hidden /> },
        { href: '/inbox', label: tn('inbox'), icon: <Inbox aria-hidden /> },
      ],
    },
    ...(projects.length
      ? [
          {
            title: t('projects'),
            items: projects.map((p) => ({
              href: `/workspace/projects/${p.id}`,
              label: p.name,
              icon: <FolderGit2 aria-hidden />,
            })),
          },
        ]
      : []),
    ...(orgs.length
      ? [
          {
            title: t('orgs'),
            items: orgs.map((m) => ({
              href: `/workspace/orgs/${m.org.id}`,
              label: m.org.name,
              icon: <Building2 aria-hidden />,
            })),
          },
        ]
      : []),
  ];
  // Last, set apart below "Register a project": the account itself, which you visit rarely.
  const account = [
    {
      title: t('accountGroup'),
      items: [
        { href: '/account', label: t('settings'), icon: <Settings aria-hidden />, exact: true },
        { href: '/account/notifications', label: t('notifications'), icon: <BellRing aria-hidden /> },
      ],
    },
  ];
  const register = (
    <Link
      href="/workspace/projects/new"
      className="mt-6 flex items-center gap-2 rounded-lg border border-dashed border-[#3a3a3a] px-3 py-2.5 text-sm text-muted-foreground transition-colors hover:border-primary/50 hover:text-primary"
    >
      <Plus aria-hidden className="size-4" />
      {t('newProject')}
    </Link>
  );
  return (
    <div className="mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)] gap-6 px-5 py-6 sm:px-8 sm:py-8 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-12">
      {/* Small screens: one compact bar naming where you are; the full list opens on demand. */}
      <nav aria-label={t('nav')} className="lg:hidden">
        <MenuDisclosure
          className="group relative"
          summaryClassName="flex min-h-11 items-center justify-between gap-3 rounded-lg border border-border bg-card px-3 text-sm group-open:border-[#4a4a4a]"
          summary={
            <>
              <SideNavCurrent groups={[...groups, ...account]} fallback={t('nav')} />
              <ChevronDown
                aria-hidden
                className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
              />
            </>
          }
        >
          <div className="absolute inset-x-0 z-30 mt-2 max-h-[70dvh] overflow-y-auto rounded-xl border border-border bg-popover p-2 shadow-[0_12px_32px_-12px_rgb(0_0_0/0.6)]">
            <SideNav groups={groups} />
            {register}
            <div className="mt-6">
              <SideNav groups={account} />
            </div>
          </div>
        </MenuDisclosure>
      </nav>
      <aside aria-label={t('nav')} className="hidden min-w-0 lg:sticky lg:top-24 lg:block lg:self-start">
        <SideNav groups={groups} />
        {register}
        <div className="mt-6">
          <SideNav groups={account} />
        </div>
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
