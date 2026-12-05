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
    <main className="max-w-lg space-y-4">
      <h1 className="text-2xl font-semibold">{t('newProject')}</h1>
      <p className="text-sm text-muted-foreground">{t('newProjectHelp')}</p>
      <NewProjectForm orgs={orgs.map((m) => ({ id: m.org.id, name: m.org.name }))} />
    </main>
  );
}
