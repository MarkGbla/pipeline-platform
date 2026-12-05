import { DisbursementBody, IdParams } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

/** Record a payment made outside Pipeline (no money moves here). */
export const POST = apiHandler(
  { params: IdParams, body: DisbursementBody },
  async ({ actor, params, body, services, meta }) => ({
    status: 201,
    body: await services.milestones.recordDisbursement(actor, params.id, body, meta),
  }),
);
