import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

/** Attach unclaimed merged-PR credits to me via my linked GitHub account. */
export const POST = apiHandler({}, async ({ actor, services, meta }) => ({
  body: await services.contributors.claim(actor, meta),
}));
