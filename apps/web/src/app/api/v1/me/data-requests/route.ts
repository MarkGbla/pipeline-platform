import { DataRequestBody } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

export const GET = apiHandler({}, async ({ actor, services }) => ({
  body: await services.privacy.myRequests(actor),
}));

/** Correction, objection or a handled export. Deletion has its own route (with confirmation). */
export const POST = apiHandler({ body: DataRequestBody }, async ({ actor, body, services, meta }) => ({
  status: 201,
  body: await services.privacy.request(actor, body.type, body.note, meta),
}));
