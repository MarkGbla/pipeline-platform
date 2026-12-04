import { IdParams } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

export const POST = apiHandler({ params: IdParams }, async ({ actor, params, services, meta }) => ({
  status: 202,
  body: await services.admission.submit(actor, params.id, meta),
}));
