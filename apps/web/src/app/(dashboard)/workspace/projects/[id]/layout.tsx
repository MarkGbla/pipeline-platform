import { DomainError } from '@pipeline/domain';
import { ArticleIcon } from '@phosphor-icons/react/dist/ssr/Article';
import { ClipboardTextIcon } from '@phosphor-icons/react/dist/ssr/ClipboardText';
import { FolderSimpleIcon } from '@phosphor-icons/react/dist/ssr/FolderSimple';
import { GearSixIcon } from '@phosphor-icons/react/dist/ssr/GearSix';
import { GiftIcon } from '@phosphor-icons/react/dist/ssr/Gift';
import { LayoutIcon } from '@phosphor-icons/react/dist/ssr/Layout';
import { MapTrifoldIcon } from '@phosphor-icons/react/dist/ssr/MapTrifold';
import { SquaresFourIcon } from '@phosphor-icons/react/dist/ssr/SquaresFour';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { NavLinks } from '@/components/nav-links';
import { ProjectState } from '@/components/project-state';
import { requireUser } from '@/server/actor';
import { getContainer } from '@/server/container';
import { AssistantDock } from './assistant/dock';

/** Every project page shares the name, the state and the tabs, so the owner always knows where they are. */
export default async function ProjectLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const actor = await requireUser(`/workspace/projects/${id}`);
  const t = await getTranslations('Project');
  let project;
  try {
    project = await getContainer().services.projects.getForOwner(actor, id);
  } catch (e) {
    if (e instanceof DomainError && e.code === 'project.not_found') notFound();
    throw e;
  }
  const base = `/workspace/projects/${id}`;
  const live = project.state === 'APPROVED' || project.state === 'SUSPENDED';
  const approved = project.state === 'APPROVED';
  // Ordered by the owner's path: see the gaps, close them, then prepare the application.
  const tabs = [
    { href: base, label: t('overview'), icon: <SquaresFourIcon weight="duotone" aria-hidden />, exact: true },
    ...(live
      ? [
          {
            href: `${base}/roadmap`,
            label: t('roadmap'),
            icon: <MapTrifoldIcon weight="duotone" aria-hidden />,
          },
          ...(approved
            ? [
                {
                  href: `${base}/application`,
                  label: t('application'),
                  icon: <ClipboardTextIcon weight="duotone" aria-hidden />,
                },
              ]
            : []),
          ...(approved
            ? [
                {
                  href: `${base}/showcase`,
                  label: t('showcase'),
                  icon: <LayoutIcon weight="duotone" aria-hidden />,
                },
                {
                  href: `${base}/updates`,
                  label: t('updates'),
                  icon: <ArticleIcon weight="duotone" aria-hidden />,
                },
                {
                  href: `${base}/rewards`,
                  label: t('rewards'),
                  icon: <GiftIcon weight="duotone" aria-hidden />,
                },
              ]
            : []),
        ]
      : []),
    { href: `${base}/settings`, label: t('settings'), icon: <GearSixIcon weight="duotone" aria-hidden /> },
  ];

  return (
    <main className={`space-y-8 ${live ? 'pb-20' : ''}`}>
      <header className="space-y-6">
        <div className="flex flex-wrap items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-lg border border-border bg-card text-primary">
            <FolderSimpleIcon weight="duotone" aria-hidden className="size-5" />
          </span>
          <h1 className="min-w-0 text-3xl font-semibold tracking-tight [overflow-wrap:anywhere] sm:text-4xl">
            {project.name}
          </h1>
          <ProjectState state={project.state} />
        </div>
        <nav aria-label={t('sections')} className="border-b border-border">
          <NavLinks offset={-1} items={tabs} />
        </nav>
      </header>
      {children}
      {/* The assistant floats over every tab of a live project, so a question never means leaving the page. */}
      {live && <AssistantDock projectId={id} />}
    </main>
  );
}
