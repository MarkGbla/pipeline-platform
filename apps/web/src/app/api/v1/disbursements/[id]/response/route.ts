import { DisbursementResponseBody, IdParams } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

export const POST = apiHandler(
  { params: IdParams, body: DisbursementResponseBody },
  async ({ actor, params, body, services, meta }) => ({
    body: await services.milestones.respondDisbursement(actor, params.id, body, meta),
  }),
);
