import { IdParams, RewardProposeBody } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

export const POST = apiHandler(
  { params: IdParams, body: RewardProposeBody },
  async ({ actor, params, body, services, meta }) => ({
    status: 201,
    body: await services.rewards.propose(actor, params.id, body, meta),
  }),
);
