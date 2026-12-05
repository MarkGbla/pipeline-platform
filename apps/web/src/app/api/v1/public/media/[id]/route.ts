import { z } from 'zod';
import { getContainer } from '@/server/container';
import { streamImage } from '@/server/media';

export const runtime = 'nodejs';

/** A showcase image of a public project. 404 for anything else, including media of hidden projects. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = z.uuid().safeParse((await params).id);
  const size = new URL(req.url).searchParams.get('size') === 'thumb' ? 'thumb' : undefined;
  const key = id.success ? await getContainer().services.projectMedia.servingKey(id.data, size) : null;
  if (!key) return new Response(null, { status: 404 });
  // Each upload gets a new id, so a cached copy never goes stale; a removed image 404s for new requests.
  return streamImage(key, 'public, max-age=3600, stale-while-revalidate=86400');
}
