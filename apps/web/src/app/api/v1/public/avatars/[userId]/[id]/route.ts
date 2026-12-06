import { z } from 'zod';
import { getContainer } from '@/server/container';
import { streamImage } from '@/server/media';

export const runtime = 'nodejs';

/** Someone's current profile photo, while they show it. 404 for anything else. */
export async function GET(_req: Request, { params }: { params: Promise<{ userId: string; id: string }> }) {
  const p = z.object({ userId: z.uuid(), id: z.uuid() }).safeParse(await params);
  const key = p.success ? await getContainer().services.avatars.servingKey(p.data.userId, p.data.id) : null;
  if (!key) return new Response(null, { status: 404 });
  // A new upload gets a new id, so caching never shows a stale photo; a removed one 404s for new requests.
  return streamImage(key, 'public, max-age=3600, stale-while-revalidate=86400');
}
