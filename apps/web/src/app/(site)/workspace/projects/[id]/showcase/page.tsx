import { DomainError } from '@pipeline/domain';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { requireUser } from '@/server/actor';
import { getContainer } from '@/server/container';
import { ShowcaseEditor } from './editor';

export default async function ShowcasePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const actor = await requireUser(`/workspace/projects/${id}/showcase`);
  const s = getContainer().services;
  const t = await getTranslations('Showcase');
  let project, data;
  try {
    [project, data] = await Promise.all([
      s.projects.getForOwner(actor, id),
      s.projectMedia.listForOwner(actor, id),
    ]);
  } catch (e) {
    if (e instanceof DomainError && e.code === 'project.not_found') notFound();
    throw e;
  }
  return (
    <div className="space-y-8">
      <header className="space-y-1">
        <h2 className="text-xl font-semibold">{t('title')}</h2>
        <p className="max-w-[70ch] text-sm text-muted-foreground">{t('lede')}</p>
      </header>
      {project.state === 'APPROVED' ? (
        <ShowcaseEditor
          projectId={id}
          media={data.media.map((m) => ({ ...m, createdAt: undefined }))}
          demoVideoUrl={data.demoVideoUrl}
          canEdit={data.canEdit}
          limit={data.limit}
        />
      ) : (
        <p className="rounded-2xl border border-dashed border-[#3a3a3a] p-6 text-muted-foreground">
          {t('notLive')}
        </p>
      )}
    </div>
  );
}
