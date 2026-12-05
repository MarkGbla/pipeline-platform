import { DeletionRequestBody } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

export const POST = apiHandler({ body: DeletionRequestBody }, async ({ actor, body, services, meta }) => ({
  status: 201,
  body: await services.privacy.request(actor, 'DELETION', body.note, meta),
}));
