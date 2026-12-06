import { IdParams } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

/** Owner restores their archived project to the state it was archived from. */
export const POST = apiHandler({ params: IdParams }, async ({ actor, params, services, meta }) => ({
  body: await services.projects.restore(actor, params.id, meta),
}));
