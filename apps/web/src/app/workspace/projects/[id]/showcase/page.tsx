import { DomainError } from '@pipeline/domain';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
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
    <main className="space-y-8">
      <header className="animate-rise space-y-3">
        <Link
          href={`/workspace/projects/${id}`}
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft aria-hidden className="size-4" />
          {project.name}
        </Link>
        <h1 className="text-3xl font-medium tracking-[-0.02em] sm:text-4xl">{t('title')}</h1>
        <p className="max-w-[65ch] text-muted-foreground">{t('lede')}</p>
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
    </main>
  );
}
