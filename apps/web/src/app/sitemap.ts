import type { MetadataRoute } from 'next';
import { siteUrl } from '@/lib/seo';
import { getContainer } from '@/server/container';

// Reads the database on every request; never prerendered at build time.
export const dynamic = 'force-dynamic';

const STATIC = [
  '/',
  '/explore',
  '/tasks',
  '/tour',
  '/about',
  '/digital-public-goods',
  '/compliance',
  '/guidelines',
  '/privacy',
  '/terms',
  '/cookies',
  '/dpa',
];

/** The public site: fixed pages, then every public project, profile and organization. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const { projects, people, orgs } = await getContainer().services.owners.sitemap();
  return [
    ...STATIC.map((path) => ({ url: new URL(path, base).href })),
    ...[...projects, ...people, ...orgs].map((e) => ({
      url: new URL(e.path, base).href,
      lastModified: e.updatedAt,
    })),
  ];
}
