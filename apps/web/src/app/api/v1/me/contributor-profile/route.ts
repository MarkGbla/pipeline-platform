import { ContributorProfileBody } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

export const GET = apiHandler({}, async ({ actor, services }) => ({
  body: await services.contributors.getMine(actor),
}));

export const PUT = apiHandler({ body: ContributorProfileBody }, async ({ actor, body, services, meta }) => ({
  body: await services.contributors.updateMine(actor, body, meta),
}));
