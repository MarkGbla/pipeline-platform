import 'server-only';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

/** The public site's origin, for absolute URLs in link previews, the sitemap and robots.txt. */
export const siteUrl = () => new URL(process.env.APP_URL ?? process.env.AUTH_URL ?? 'http://localhost:3000');

/** Signed-in, token and admin pages: never in search results. */
export const PRIVATE: Metadata = { robots: { index: false, follow: false } };

/**
 * Title, description, canonical URL and link-preview text for a public page. Open Graph is set in full here because
 * Next replaces (not merges) a parent's openGraph; the preview image comes from the nearest opengraph-image file.
 */
export function pageMeta(path: string, title: string, description?: string | null): Metadata {
  const desc = description?.replace(/\s+/g, ' ').trim().slice(0, 300) || undefined;
  return {
    title,
    description: desc,
    alternates: { canonical: path },
    openGraph: {
      type: 'website',
      siteName: 'Pipeline',
      locale: 'en_US',
      url: path,
      title,
      description: desc,
    },
  };
}

/** A static page's metadata from the server-only `Meta` messages. */
export async function staticMeta(key: string, path: string): Promise<Metadata> {
  const t = await getTranslations(`Meta.${key}`);
  return pageMeta(path, t('title'), t.has('description') ? t('description') : undefined);
}
