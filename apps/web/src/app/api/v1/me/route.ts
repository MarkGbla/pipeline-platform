import { ProfilePatchBody } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

export const GET = apiHandler({}, async ({ actor, services }) => ({
  body: await services.identity.getMe(actor),
}));

export const PATCH = apiHandler({ body: ProfilePatchBody }, async ({ actor, body, services, meta }) => ({
  body: await services.identity.updateProfile(actor, body, meta),
}));
