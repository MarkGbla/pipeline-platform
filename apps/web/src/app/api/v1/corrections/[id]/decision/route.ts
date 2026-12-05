import { CorrectionDecisionBody, IdParams } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

export const POST = apiHandler(
  { params: IdParams, body: CorrectionDecisionBody },
  async ({ actor, params, body, services, meta }) => ({
    body: await services.contributions.decideCorrection(actor, params.id, body.approve, body.note, meta),
  }),
);
