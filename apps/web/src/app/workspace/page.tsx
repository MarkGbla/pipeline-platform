import Link from 'next/link';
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
  return (
    <main className="space-y-10">
      <p className="text-sm">
        <Link href="/workspace/profile" className="font-medium underline">
          {t('profile')}
        </Link>
      </p>
      <section aria-labelledby="projects-h">
        <div className="flex items-center justify-between">
          <h1 id="projects-h" className="text-2xl font-semibold">
            {t('projects')}
          </h1>
          <Link href="/workspace/projects/new" className={buttonVariants()}>
            {t('newProject')}
          </Link>
        </div>
        {projects.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">{t('noProjects')}</p>
        ) : (
          <ul className="mt-4 divide-y rounded-lg border">
            {projects.map((p) => (
              <li key={p.id} className="flex items-center justify-between p-3">
                <Link href={`/workspace/projects/${p.id}`} className="font-medium hover:underline">
                  {p.name}
                </Link>
                <span className="text-sm text-muted-foreground">
                  {ts(p.state)} · {t(`roles.${p.members[0]?.role ?? 'COLLABORATOR'}`)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section aria-labelledby="orgs-h">
        <div className="flex items-center justify-between">
          <h2 id="orgs-h" className="text-xl font-semibold">
            {t('orgs')}
          </h2>
          <Link href="/workspace/orgs/new" className={buttonVariants({ variant: 'outline' })}>
            {t('newOrg')}
          </Link>
        </div>
        {orgs.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">{t('noOrgs')}</p>
        ) : (
          <ul className="mt-4 divide-y rounded-lg border">
            {orgs.map((m) => (
              <li key={m.org.id} className="flex items-center justify-between p-3">
                <Link href={`/workspace/orgs/${m.org.id}`} className="font-medium hover:underline">
                  {m.org.name}
                </Link>
                <span className="text-sm text-muted-foreground">{t(`orgRoles.${m.role}`)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
