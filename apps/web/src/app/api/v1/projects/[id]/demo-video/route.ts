import { DemoVideoBody, IdParams } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

export const PUT = apiHandler(
  { params: IdParams, body: DemoVideoBody },
  async ({ actor, params, body, services, meta }) => ({
    body: await services.projectMedia.setDemoVideo(actor, params.id, body.url, meta),
  }),
);
