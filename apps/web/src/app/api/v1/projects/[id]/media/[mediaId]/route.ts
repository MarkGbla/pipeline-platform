import { ProjectMediaParams, ProjectMediaPatchBody } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';
import { currentActor } from '@/server/actor';
import { getContainer } from '@/server/container';
import { streamImage } from '@/server/media';

export const runtime = 'nodejs';

export const PATCH = apiHandler(
  { params: ProjectMediaParams, body: ProjectMediaPatchBody },
  async ({ actor, params, body, services, meta }) => {
    await services.projectMedia.update(actor, params.id, params.mediaId, body, meta);
    return { status: 204 };
  },
);

export const DELETE = apiHandler(
  { params: ProjectMediaParams },
  async ({ actor, params, services, meta }) => {
    await services.projectMedia.remove(actor, params.id, params.mediaId, meta);
    return { status: 204 };
  },
);

/** The image for the team's own editor (works while the project is unlisted too). Anyone else gets 404. */
export async function GET(_req: Request, { params }: { params: Promise<unknown> }) {
  const p = ProjectMediaParams.safeParse(await params);
  const key = p.success
    ? await getContainer()
        .services.projectMedia.ownerKey(await currentActor(), p.data.id, p.data.mediaId)
        .catch(() => null)
    : null;
  return key ? streamImage(key, 'private, max-age=300') : new Response(null, { status: 404 });
}
