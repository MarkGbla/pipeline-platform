import { ArrowRight, ChevronRight } from 'lucide-react';
import { Pip } from '@/components/brand/pip';
import Link from 'next/link';
import { Reveal } from '@/components/motion';
import { getTranslations } from 'next-intl/server';
import { ProjectState } from '@/components/project-state';
import { buttonVariants } from '@/components/ui/button';
import { requireUser } from '@/server/actor';
import { getContainer } from '@/server/container';
import { EmptyState } from '@/components/empty-state';

export default async function Workspace() {
  const actor = await requireUser('/workspace');
  const t = await getTranslations('Workspace');
  const s = getContainer().services;
  const [projects, orgs, nudge] = await Promise.all([
    s.projects.listMine(actor),
    s.organizations.listMine(actor),
    s.owners.profileNudge(actor),
  ]);
  const row =
    'group flex items-center justify-between gap-4 rounded-xl border border-border bg-card px-5 py-4 transition-colors hover:border-[#3a3a3a]';
  return (
    <main className="space-y-12">
      <header className="animate-rise">
        <h1 className="text-3xl font-medium tracking-[-0.02em] sm:text-4xl">{t('title')}</h1>
        <p className="mt-2 text-muted-foreground">{t('lede')}</p>
      </header>
      {nudge && (
        // Stays until the profile can show their accepted projects; the inbox notice is the one-time ping.
        <aside
          aria-labelledby="share-h"
          className="flex flex-col gap-5 rounded-2xl border border-primary/25 bg-primary/[0.04] p-5 sm:flex-row sm:items-center sm:p-6"
        >
          <Pip mood="happy" className="size-14 shrink-0" />
          <div className="min-w-0 flex-1 space-y-1">
            <h2 id="share-h" className="font-medium text-balance">
              {t(nudge.kind === 'create' ? 'shareCreateTitle' : 'shareProjectsTitle', {
                count: nudge.projects,
              })}
            </h2>
            <p className="text-sm text-muted-foreground">
              {t(nudge.kind === 'create' ? 'shareCreateBody' : 'shareProjectsBody')}
            </p>
          </div>
          <Link href="/workspace/profile" className={`${buttonVariants({ size: 'lg' })} shrink-0`}>
            {t(nudge.kind === 'create' ? 'shareCreateAction' : 'shareProjectsAction')}
            <ArrowRight aria-hidden />
          </Link>
        </aside>
      )}
      <section aria-labelledby="projects-h">
        <div className="flex items-center justify-between gap-4">
          <h2 id="projects-h" className="text-lg font-medium">
            {t('projects')}
          </h2>
          <Link href="/workspace/projects/new" className={buttonVariants()}>
            {t('newProject')}
          </Link>
        </div>
        {projects.length === 0 ? (
          <EmptyState className="mt-4" seed={11} title={t('noProjectsTitle')} body={t('noProjectsBody')} />
        ) : (
          <ul className="mt-4 space-y-2">
            {projects.map((p, i) => (
              <Reveal as="li" key={p.id} delay={i * 0.04}>
                <Link href={`/workspace/projects/${p.id}`} className={row}>
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{p.name}</span>
                    <span className="text-sm text-muted-foreground">
                      {t(`roles.${p.members[0]?.role ?? 'COLLABORATOR'}`)}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-3">
                    <ProjectState state={p.state} />
                    <ChevronRight
                      aria-hidden
                      className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                    />
                  </span>
                </Link>
              </Reveal>
            ))}
          </ul>
        )}
      </section>
      <section aria-labelledby="orgs-h">
        <div className="flex items-center justify-between gap-4">
          <h2 id="orgs-h" className="text-lg font-medium">
            {t('orgs')}
          </h2>
          <Link href="/workspace/orgs/new" className={buttonVariants({ variant: 'outline' })}>
            {t('newOrg')}
          </Link>
        </div>
        {orgs.length === 0 ? (
          <EmptyState className="mt-4" size="sm" seed={23} title={t('noOrgs')} />
        ) : (
          <ul className="mt-4 space-y-2">
            {orgs.map((m) => (
              <li key={m.org.id}>
                <Link href={`/workspace/orgs/${m.org.id}`} className={row}>
                  <span className="truncate font-medium">{m.org.name}</span>
                  <span className="shrink-0 text-sm text-muted-foreground">{t(`orgRoles.${m.role}`)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
