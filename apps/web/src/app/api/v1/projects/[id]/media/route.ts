import { IdParams } from '@pipeline/contracts';
import { DomainError } from '@pipeline/domain';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

/** Multipart: `file` (PNG, JPEG or WebP, up to 4 MB), optional `kind` and `caption`. Re-encoded on the server. */
export const POST = apiHandler({ params: IdParams }, async ({ req, actor, params, services, meta }) => {
  const form = await req.formData().catch(() => null);
  const file = form?.get('file');
  if (!(file instanceof File)) throw new DomainError('VALIDATION', 'media.file_required', 'Attach an image');
  const media = await services.projectMedia.add(
    actor,
    params.id,
    {
      data: new Uint8Array(await file.arrayBuffer()),
      kind: (form!.get('kind') as string | null) ?? undefined,
      caption: (form!.get('caption') as string | null) ?? undefined,
    },
    meta,
  );
  return { status: 201, body: media };
});
