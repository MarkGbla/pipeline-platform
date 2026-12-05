import 'server-only';
import { getContainer } from './container';

/** Streams an object from private storage through this origin (CSP img-src 'self'; the bucket stays private). */
export async function streamImage(key: string, cacheControl: string) {
  const upstream = await fetch(await getContainer().storage.presignDownload(key, 60));
  if (!upstream.ok || !upstream.body) return new Response(null, { status: 502 });
  return new Response(upstream.body, {
    headers: {
      'content-type': 'image/webp',
      'cache-control': cacheControl,
      'x-content-type-options': 'nosniff',
    },
  });
}
