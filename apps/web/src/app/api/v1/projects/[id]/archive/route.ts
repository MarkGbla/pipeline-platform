import { IdParams } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

/** Owner archives the project: hidden and frozen, history kept, restorable. */
export const POST = apiHandler({ params: IdParams }, async ({ actor, params, services, meta }) => ({
  body: await services.projects.archive(actor, params.id, meta),
}));
