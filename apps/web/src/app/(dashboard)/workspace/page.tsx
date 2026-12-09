import { ArrowRightIcon } from '@phosphor-icons/react/dist/ssr/ArrowRight';
import { BuildingsIcon } from '@phosphor-icons/react/dist/ssr/Buildings';
import { CaretRightIcon } from '@phosphor-icons/react/dist/ssr/CaretRight';
import { FolderSimpleIcon } from '@phosphor-icons/react/dist/ssr/FolderSimple';
import { PlusIcon } from '@phosphor-icons/react/dist/ssr/Plus';
import { UserCircleIcon } from '@phosphor-icons/react/dist/ssr/UserCircle';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { ProjectState } from '@/components/project-state';
import { buttonVariants } from '@/components/ui/button';
import { currentActor, requireUser } from '@/server/actor';
import { getContainer } from '@/server/container';
import { EmptyState } from '@/components/empty-state';
import { WorkspaceTour } from './workspace-tour';

const row =
  'group grid min-h-16 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 px-4 py-3 text-sm hover:bg-accent focus-visible:outline-offset-[-2px] sm:px-5';
const tile =
  'grid size-8 shrink-0 place-items-center rounded-md border border-border bg-background/40 text-muted-foreground';
const panel = 'scroll-mt-20 overflow-hidden rounded-xl border border-border bg-card';
const heading = 'flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-4 sm:px-5';

async function claimTour() {
  'use server';
  const actor = await currentActor();
  return actor.kind === 'user' && getContainer().services.identity.claimWorkspaceTour(actor);
}

export default async function Workspace() {
  const actor = await requireUser('/workspace');
  const t = await getTranslations('Workspace');
  const s = getContainer().services;
  const [projects, orgs, nudge, offerTour] = await Promise.all([
    s.projects.listMine(actor),
    s.organizations.listMine(actor),
    s.owners.profileNudge(actor),
    s.identity.hasPendingWorkspaceTour(actor),
  ]);

  return (
    <main>
      <header className="mb-7 flex flex-wrap items-start justify-between gap-4 border-b border-border pb-6">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{t('title')}</h1>
          <p className="mt-2 text-sm text-muted-foreground sm:text-base">{t('lede')}</p>
        </div>
        <WorkspaceTour offerTour={offerTour} claimTour={claimTour} />
      </header>
      <div className="grid items-start gap-8 xl:grid-cols-[minmax(0,1fr)_10rem]">
        <div className="min-w-0 space-y-6">
          {nudge && (
            <aside
              aria-labelledby="share-h"
              className="flex flex-wrap items-center gap-4 rounded-xl border border-primary/20 bg-primary/5 p-4 sm:p-5"
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                <UserCircleIcon weight="duotone" aria-hidden className="size-6" />
              </span>
              <div className="min-w-[min(100%,12rem)] flex-1 space-y-1">
                <h2 id="share-h" className="font-medium">
                  {t(nudge.kind === 'create' ? 'shareCreateTitle' : 'shareProjectsTitle', {
                    count: nudge.projects,
                  })}
                </h2>
                <p className="text-sm text-muted-foreground">
                  {t(nudge.kind === 'create' ? 'shareCreateBody' : 'shareProjectsBody')}
                </p>
              </div>
              <Link href="/workspace/profile" className={buttonVariants({ variant: 'outline' })}>
                {t(nudge.kind === 'create' ? 'shareCreateAction' : 'shareProjectsAction')}
                <ArrowRightIcon aria-hidden />
              </Link>
            </aside>
          )}
          <section id="projects" aria-labelledby="projects-h" className={panel}>
            <div data-workspace-tour="projects" className={heading}>
              <div className="flex items-center gap-2.5">
                <FolderSimpleIcon weight="duotone" aria-hidden className="size-5 text-primary" />
                <h2 id="projects-h" className="text-lg font-medium">
                  {t('projects')}
                </h2>
              </div>
              <Link href="/workspace/projects/new" className={buttonVariants()}>
                <PlusIcon weight="bold" aria-hidden />
                {t('newProject')}
              </Link>
            </div>
            {projects.length === 0 ? (
              <EmptyState
                className="m-4 sm:m-5"
                seed={11}
                title={t('noProjectsTitle')}
                body={t('noProjectsBody')}
              />
            ) : (
              <ul className="divide-y divide-border">
                {projects.map((p) => (
                  <li key={p.id}>
                    <Link href={`/workspace/projects/${p.id}`} className={row}>
                      <span className="flex min-w-0 items-center gap-3">
                        <span className={tile}>
                          <FolderSimpleIcon weight="duotone" aria-hidden className="size-4" />
                        </span>
                        <span className="min-w-0">
                          <span className="block font-medium [overflow-wrap:anywhere]">{p.name}</span>
                          <span className="block text-xs text-muted-foreground">
                            {t(`roles.${p.members[0]?.role ?? 'COLLABORATOR'}`)}
                          </span>
                        </span>
                      </span>
                      <span className="flex items-center gap-2 sm:gap-3">
                        <ProjectState state={p.state} />
                        <CaretRightIcon
                          aria-hidden
                          className="hidden size-4 text-muted-foreground group-hover:text-foreground sm:block"
                        />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section id="organizations" aria-labelledby="orgs-h" className={panel}>
            <div className={heading}>
              <div className="flex items-center gap-2.5">
                <BuildingsIcon weight="duotone" aria-hidden className="size-5 text-primary" />
                <h2 id="orgs-h" className="text-lg font-medium">
                  {t('orgs')}
                </h2>
              </div>
              <Link href="/workspace/orgs/new" className={buttonVariants({ variant: 'outline' })}>
                <PlusIcon weight="bold" aria-hidden />
                {t('newOrg')}
              </Link>
            </div>
            {orgs.length === 0 ? (
              <EmptyState className="m-4 sm:m-5" size="sm" seed={23} title={t('noOrgs')} />
            ) : (
              <ul className="divide-y divide-border">
                {orgs.map(({ org, role }) => (
                  <li key={org.id}>
                    <Link href={`/workspace/orgs/${org.id}`} className={row}>
                      <span className="flex min-w-0 items-center gap-3 font-medium [overflow-wrap:anywhere]">
                        <span className={tile}>
                          <BuildingsIcon weight="duotone" aria-hidden className="size-4" />
                        </span>
                        {org.name}
                      </span>
                      <span className="flex items-center gap-2 text-xs text-muted-foreground sm:gap-3">
                        {t(`orgRoles.${role}`)}
                        <CaretRightIcon
                          aria-hidden
                          className="hidden size-4 group-hover:text-foreground sm:block"
                        />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
        <nav
          aria-label={t('onThisPage')}
          className="sticky top-24 hidden border-l border-border pl-4 xl:block"
        >
          <p className="mb-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            {t('onThisPage')}
          </p>
          <ul className="space-y-1 text-sm">
            <li>
              <a href="#projects" className="block rounded-sm py-1.5 hover:text-primary">
                {t('projects')}
              </a>
            </li>
            <li>
              <a href="#organizations" className="block rounded-sm py-1.5 hover:text-primary">
                {t('orgs')}
              </a>
            </li>
          </ul>
        </nav>
      </div>
    </main>
  );
}
