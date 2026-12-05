import { IdParams, RewardActionBody } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

export const POST = apiHandler(
  { params: IdParams, body: RewardActionBody },
  async ({ actor, params, body, services, meta }) => ({
    body:
      body.action === 'commit'
        ? await services.rewards.commit(actor, params.id, meta)
        : body.action === 'record'
          ? await services.rewards.recordExternal(actor, params.id, body.note, meta)
          : await services.rewards.cancel(actor, params.id, body.reason, meta),
  }),
);
