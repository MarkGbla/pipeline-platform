import { AppealBody, IdParams } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

/** The affected user appeals a moderation action (once). */
export const POST = apiHandler(
  { params: IdParams, body: AppealBody },
  async ({ actor, params, body, services, meta }) => ({
    status: 201,
    body: await services.moderation.appeal(actor, params.id, body.text, meta),
  }),
);
