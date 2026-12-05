import { IdParams } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

/** Re-run the evidence mapping now (no AI). Owner-touched answers only get suggestions. */
export const POST = apiHandler({ params: IdParams }, async ({ actor, params, services }) => ({
  body: await services.applicationPopulation.refresh(actor, params.id),
}));
