import type { MetadataRoute } from 'next';
import { siteUrl } from '@/lib/seo';

export const dynamic = 'force-dynamic';

/**
 * Crawl the public site; skip the API and the admin console. Signed-in and token pages are left crawlable on purpose
 * so search engines can see their noindex tag (a Disallow would hide it).
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/api/', '/admin'] },
    sitemap: new URL('/sitemap.xml', siteUrl()).href,
  };
}
