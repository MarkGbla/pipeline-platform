import { DomainError } from '@pipeline/domain';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { ProjectUpdates } from '@/components/updates/project-updates';
import { requireUser } from '@/server/actor';
import { getContainer } from '@/server/container';

/** The team writes the project's updates here; they appear on its public page, below GitHub activity. */
export default async function UpdatesPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const actor = await requireUser(`/workspace/projects/${id}/updates`);
  const t = await getTranslations('Updates');
  let project;
  try {
    project = await getContainer().services.projects.getForOwner(actor, id);
  } catch (e) {
    if (e instanceof DomainError && e.code === 'project.not_found') notFound();
    throw e;
  }
  // Updates live on the public page, which exists only while the project is accepted and public.
  if (project.state !== 'APPROVED' || project.visibility !== 'PUBLIC')
    return (
      <p className="rounded-2xl border border-dashed border-[#3a3a3a] p-6 text-muted-foreground">
        {t('notLive')}
      </p>
    );
  return <ProjectUpdates slug={project.slug} manage />;
}
