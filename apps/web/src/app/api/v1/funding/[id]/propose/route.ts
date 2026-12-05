import { AgreementDraftBody, IdParams } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

export const POST = apiHandler(
  { params: IdParams, body: AgreementDraftBody },
  async ({ actor, params, body, services, meta }) => ({
    status: 201,
    body: await services.funding.propose(actor, params.id, body, meta),
  }),
);
