import type { Metadata } from 'next';
import { getTranslations as metaT } from 'next-intl/server';
import { pageMeta } from '@/lib/seo';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { ProjectShowcase } from '@/components/project-showcase';
import { currentActor } from '@/server/actor';
import { loadProject, loadShowcase } from '../_data';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const p = await loadProject((await params).slug);
  const t = await metaT('Meta.project');
  return pageMeta(
    `/projects/${p.slug}/showcase`,
    `${t('showcase')} · ${p.name}`,
    p.summary || t('fallback', { name: p.name }),
  );
}

/** Everything a project shows of itself: screens, phone screens, photos and its demo video. */
export default async function ProjectShowcasePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [p, showcase, actor] = await Promise.all([loadProject(slug), loadShowcase(slug), currentActor()]);
  if (!showcase || (showcase.media.length === 0 && !showcase.demoVideoUrl)) notFound();
  const ts = await getTranslations('Showcase.public');
  return (
    <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8">
      <ProjectShowcase
        projectId={showcase.projectId}
        media={showcase.media.map(({ id, kind, caption, width, height }, n) => ({
          id,
          kind,
          caption,
          width,
          height,
          alt: caption || ts('alt', { project: p.name, n: n + 1 }),
        }))}
        demoVideoUrl={showcase.demoVideoUrl}
        canModerate={actor.kind === 'user' && actor.platformRoles.includes('ADMIN')}
        labels={{
          title: ts('title'),
          watch: ts('watch'),
          phones: ts('phones'),
          open: ts('open'),
          close: ts('close'),
          prev: ts('prev'),
          next: ts('next'),
          remove: ts('remove'),
        }}
      />
    </div>
  );
}
