import { IdParams } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

export const POST = apiHandler({ params: IdParams }, async ({ actor, params, services, meta }) => ({
  body: await services.jobMonitor.discard(actor, params.id, meta),
}));
