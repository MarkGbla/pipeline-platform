import { DomainError } from '@pipeline/domain';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

/** Multipart `file` (PNG, JPEG or WebP, up to 4 MB): your profile photo, re-encoded on the server. */
export const POST = apiHandler({}, async ({ req, actor, services, meta }) => {
  const file = (await req.formData().catch(() => null))?.get('file');
  if (!(file instanceof File)) throw new DomainError('VALIDATION', 'avatar.file_required', 'Attach an image');
  return {
    status: 201,
    body: await services.avatars.upload(actor, new Uint8Array(await file.arrayBuffer()), meta),
  };
});

export const DELETE = apiHandler({}, async ({ actor, services, meta }) => ({
  body: await services.avatars.remove(actor, meta),
}));
