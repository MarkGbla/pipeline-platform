import { IdParams, ReasonBody } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

export const POST = apiHandler(
  { params: IdParams, body: ReasonBody },
  async ({ actor, params, body, services, meta }) => ({
    body: await services.funding.cancel(actor, params.id, body.reason, meta),
  }),
);
