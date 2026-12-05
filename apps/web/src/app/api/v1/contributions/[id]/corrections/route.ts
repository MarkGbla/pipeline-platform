import { CorrectionBody, IdParams } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

export const POST = apiHandler(
  { params: IdParams, body: CorrectionBody },
  async ({ actor, params, body, services, meta }) => ({
    status: 201,
    body: await services.contributions.requestCorrection(actor, params.id, body.reason, body.proposal, meta),
  }),
);
