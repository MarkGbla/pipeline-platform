import { IdParams, ModerationBody } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

export const POST = apiHandler(
  { params: IdParams, body: ModerationBody },
  async ({ actor, params, body, services, meta }) => ({
    body: await services.admission.moderate(actor, params.id, body.to, body.reason, meta),
  }),
);
