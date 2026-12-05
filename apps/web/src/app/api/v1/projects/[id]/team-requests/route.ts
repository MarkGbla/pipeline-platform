import { IdParams } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

/** Maintainers: assignment requests and correction requests waiting for a decision. */
export const GET = apiHandler({ params: IdParams }, async ({ actor, params, services }) => ({
  body: await services.contributions.teamView(actor, params.id),
}));
