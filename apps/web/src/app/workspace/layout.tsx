import { Building2, FolderGit2, Inbox, LayoutGrid, Plus, UserRound } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { SideNav } from '@/components/side-nav';
import { currentActor } from '@/server/actor';
import { getContainer } from '@/server/container';

export const dynamic = 'force-dynamic';

export default async function WorkspaceLayout({ children }: { children: ReactNode }) {
  const actor = await currentActor();
  if (actor.kind !== 'user') redirect('/signin?callbackUrl=/workspace');
  const t = await getTranslations('Workspace');
  const tn = await getTranslations('Nav');
  const s = getContainer().services;
  const [projects, orgs] = await Promise.all([s.projects.listMine(actor), s.organizations.listMine(actor)]);
  return (
    <div className="mx-auto grid max-w-7xl gap-8 px-5 py-8 sm:px-8 lg:grid-cols-[15rem_1fr] lg:gap-12">
      <aside aria-label={t('nav')} className="lg:sticky lg:top-24 lg:self-start">
        <SideNav
          groups={[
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
          ]}
        />
        <Link
          href="/workspace/projects/new"
          className="mt-6 flex items-center gap-2 rounded-lg border border-dashed border-[#3a3a3a] px-3 py-2 text-sm text-muted-foreground transition-colors hover:border-primary/50 hover:text-primary"
        >
          <Plus aria-hidden className="size-4" />
          {t('newProject')}
        </Link>
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
