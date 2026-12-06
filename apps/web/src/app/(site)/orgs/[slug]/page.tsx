import { DomainError } from '@pipeline/domain';
import { ArrowUpRight } from 'lucide-react';
import type { Metadata } from 'next';
import { getTranslations as metaT } from 'next-intl/server';
import { pageMeta } from '@/lib/seo';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { getContainer } from '@/server/container';
import { contributorsBySlug } from '@/server/contributors';
import { EmptyState } from '@/components/empty-state';
import { OwnerHeader } from '@/components/owner-header';
import { ProjectCard } from '@/components/project-card';
import { ShareLink } from '@/components/share-link';
import { buttonVariants } from '@/components/ui/button';

export const dynamic = 'force-dynamic';

async function load(slug: string) {
  try {
    return await getContainer().services.owners.organization(slug);
  } catch (e) {
    if (e instanceof DomainError && e.kind === 'NOT_FOUND') notFound();
    throw e;
  }
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const o = await load((await params).slug);
  const t = await metaT('Meta.org');
  return pageMeta(`/orgs/${o.slug}`, o.name, o.description || t('fallback', { name: o.name }));
}

export default async function OrganizationPage({ params }: { params: Promise<{ slug: string }> }) {
  const o = await load((await params).slug);
  const people = await contributorsBySlug(o.projects.map((p) => p.slug));
  const t = await getTranslations('Org');
  return (
    <main id="main">
      <OwnerHeader
        eyebrow={t('eyebrow')}
        verified={o.verified ? t('verified') : undefined}
        name={o.name}
        sub={t(`types.${o.type}`)}
        about={o.description}
        seed={58}
        stats={[{ label: t('statProjects'), value: o.total }]}
        actions={
          <>
            <ShareLink path={`/orgs/${o.slug}`} title={o.name} label={t('share')} />
            {o.website && (
              <a
                href={o.website}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className={buttonVariants({ variant: 'ghost', size: 'lg' })}
              >
                {new URL(o.website).hostname}
                <ArrowUpRight aria-hidden />
              </a>
            )}
          </>
        }
      />
      <section aria-labelledby="projects-h" className="mx-auto max-w-7xl space-y-6 px-5 py-14 sm:px-8">
        <h2 id="projects-h" className="text-2xl font-medium tracking-[-0.02em]">
          {t('projects')}
        </h2>
        {o.projects.length === 0 ? (
          <EmptyState seed={59} title={t('noProjects')} body={t('noProjectsBody')} />
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {o.projects.map((p) => (
              <li key={p.slug}>
                <ProjectCard p={p} contributors={people[p.slug]} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
