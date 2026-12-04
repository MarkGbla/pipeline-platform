import { DecisionBody, IdParams } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

export const GET = apiHandler({ params: IdParams }, async ({ actor, params, services }) => ({
  body: await services.admission.reviewDetail(actor, params.id),
}));

export const POST = apiHandler(
  { params: IdParams, body: DecisionBody },
  async ({ actor, params, body, services, meta }) => ({
    body: await services.admission.decide(actor, params.id, body.decision, body.rationale, meta),
  }),
);
