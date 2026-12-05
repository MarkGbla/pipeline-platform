import { IdParams, OrgVerificationDecisionBody } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

export const POST = apiHandler(
  { params: IdParams, body: OrgVerificationDecisionBody },
  async ({ actor, params, body, services, meta }) => ({
    body: await services.orgVerification.decide(actor, params.id, body, meta),
  }),
);
