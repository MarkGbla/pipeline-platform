import { ExternalStatusBody, IdParams } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

export const GET = apiHandler({ params: IdParams }, async ({ actor, params, services }) => ({
  body: await services.externalApplication.status(actor, params.id),
}));

/** The owner reports what happened on the official portal (self-reported). */
export const PUT = apiHandler(
  { params: IdParams, body: ExternalStatusBody },
  async ({ actor, params, body, services, meta }) => ({
    body: await services.externalApplication.setStatus(actor, params.id, body, meta),
  }),
);
