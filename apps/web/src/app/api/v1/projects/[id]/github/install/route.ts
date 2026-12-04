import { IdParams } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

/** The GitHub App install URL for this project (signed state, 10 minutes). */
export const GET = apiHandler({ params: IdParams }, async ({ actor, params, services }) => ({
  body: await services.github.installUrl(actor, params.id),
}));
