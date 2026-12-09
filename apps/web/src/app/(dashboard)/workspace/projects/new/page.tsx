import { getTranslations } from 'next-intl/server';
import { requireUser } from '@/server/actor';
import { getContainer } from '@/server/container';
import { NewProjectForm } from './form';

export default async function NewProject() {
  const t = await getTranslations('Workspace');
  const orgs = (
    await getContainer().services.organizations.listMine(await requireUser('/workspace/projects/new'))
  ).filter((m) => m.role === 'OWNER' || m.role === 'ADMIN');
  return (
    <main className="max-w-xl space-y-8">
      <header className="animate-rise space-y-3">
        <h1 className="text-3xl font-medium tracking-[-0.02em] sm:text-4xl">{t('newProject')}</h1>
        <p className="max-w-[60ch] text-muted-foreground">{t('newProjectHelp')}</p>
      </header>
      <NewProjectForm orgs={orgs.map((m) => ({ id: m.org.id, name: m.org.name }))} />
      <section aria-labelledby="after-h" className="space-y-3 border-t border-border pt-6">
        <h2 id="after-h" className="text-sm font-medium">
          {t('afterTitle')}
        </h2>
        <ol className="space-y-2 text-sm text-muted-foreground">
          {(['basics', 'purpose', 'repository', 'attestation', 'review'] as const).map((k, i) => (
            <li key={k} className="flex gap-3">
              <span className="w-4 shrink-0 text-right tabular-nums">{i + 1}</span>
              {t(`after.${k}`)}
            </li>
          ))}
        </ol>
      </section>
    </main>
  );
}
