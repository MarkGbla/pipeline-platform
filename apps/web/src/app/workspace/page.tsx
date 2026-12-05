import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { Reveal } from '@/components/motion';
import { getTranslations } from 'next-intl/server';
import { buttonVariants } from '@/components/ui/button';
import { requireUser } from '@/server/actor';
import { getContainer } from '@/server/container';

export default async function Workspace() {
  const actor = await requireUser('/workspace');
  const t = await getTranslations('Workspace');
  const ts = await getTranslations('Admin.state');
  const s = getContainer().services;
  const [projects, orgs] = await Promise.all([s.projects.listMine(actor), s.organizations.listMine(actor)]);
  const stateTone = (st: string) =>
    st === 'APPROVED'
      ? 'border-primary/30 text-primary'
      : st === 'CHANGES_REQUESTED' || st === 'REJECTED' || st === 'SUSPENDED'
        ? 'border-amber-300/30 text-amber-300'
        : 'border-[#3a3a3a] text-muted-foreground';
  const row =
    'group flex items-center justify-between gap-4 rounded-xl border border-border bg-card px-5 py-4 transition-colors hover:border-[#3a3a3a]';
  return (
    <main className="space-y-12">
      <header className="animate-rise">
        <h1 className="text-3xl font-semibold tracking-[-0.02em] sm:text-4xl">{t('title')}</h1>
        <p className="mt-2 text-muted-foreground">{t('lede')}</p>
      </header>
      <section aria-labelledby="projects-h">
        <div className="flex items-center justify-between gap-4">
          <h2 id="projects-h" className="text-lg font-semibold">
            {t('projects')}
          </h2>
          <Link href="/workspace/projects/new" className={buttonVariants()}>
            {t('newProject')}
          </Link>
        </div>
        {projects.length === 0 ? (
          <p className="mt-4 rounded-2xl border border-dashed border-[#333] px-6 py-12 text-center text-sm text-muted-foreground">
            {t('noProjects')}
          </p>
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
                    <span className={`rounded-full border px-2.5 py-0.5 text-xs ${stateTone(p.state)}`}>
                      {ts(p.state)}
                    </span>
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
          <h2 id="orgs-h" className="text-lg font-semibold">
            {t('orgs')}
          </h2>
          <Link href="/workspace/orgs/new" className={buttonVariants({ variant: 'outline' })}>
            {t('newOrg')}
          </Link>
        </div>
        {orgs.length === 0 ? (
          <p className="mt-4 rounded-2xl border border-dashed border-[#333] px-6 py-12 text-center text-sm text-muted-foreground">
            {t('noOrgs')}
          </p>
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
