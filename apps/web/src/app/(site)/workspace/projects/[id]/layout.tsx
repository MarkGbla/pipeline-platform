import { DomainError } from '@pipeline/domain';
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
    { href: base, label: t('overview'), exact: true },
    ...(live
      ? [
          { href: `${base}/roadmap`, label: t('roadmap') },
          ...(approved ? [{ href: `${base}/application`, label: t('application') }] : []),
          ...(approved
            ? [
                { href: `${base}/showcase`, label: t('showcase') },
                { href: `${base}/updates`, label: t('updates') },
                { href: `${base}/rewards`, label: t('rewards') },
              ]
            : []),
        ]
      : []),
    { href: `${base}/settings`, label: t('settings') },
  ];

  return (
    <main className={`space-y-8 ${live ? 'pb-20' : ''}`}>
      <header className="animate-rise space-y-4">
        <div className="space-y-3">
          <ProjectState state={project.state} />
          <h1 className="text-3xl font-medium tracking-[-0.02em] text-balance sm:text-4xl">{project.name}</h1>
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
