import 'server-only';
import { DomainError } from '@pipeline/domain';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { getContainer } from '@/server/container';

/** One read per request, shared by the layout, the tabs and generateMetadata. */
export const loadProject = cache(async (slug: string) => {
  try {
    return await getContainer().services.publicDiscovery.getBySlug(slug);
  } catch (e) {
    if (e instanceof DomainError && e.code === 'project.not_found') notFound();
    throw e;
  }
});

export const loadShowcase = cache((slug: string) => getContainer().services.projectMedia.listPublic(slug));
