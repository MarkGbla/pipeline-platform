import { AppealDecisionBody, IdParams } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

export const POST = apiHandler(
  { params: IdParams, body: AppealDecisionBody },
  async ({ actor, params, body, services, meta }) => ({
    body: await services.moderation.decideAppeal(actor, params.id, body, meta),
  }),
);
