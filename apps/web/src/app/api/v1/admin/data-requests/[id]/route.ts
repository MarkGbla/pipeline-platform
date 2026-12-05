import { DataRequestHandleBody, IdParams } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

/** Admin + step-up. Completing a deletion anonymizes the person. */
export const POST = apiHandler(
  { params: IdParams, body: DataRequestHandleBody },
  async ({ actor, params, body, services, meta }) => ({
    body: await services.privacy.handle(actor, params.id, body, meta),
  }),
);
