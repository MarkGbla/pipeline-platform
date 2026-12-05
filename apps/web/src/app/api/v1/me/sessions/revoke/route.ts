import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

/** Signs the current user out on every device. */
export const POST = apiHandler({}, async ({ actor, services, meta }) => ({
  body: await services.identity.revokeAllOwn(actor, meta),
}));
