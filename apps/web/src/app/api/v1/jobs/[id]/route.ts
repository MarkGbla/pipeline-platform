import { JobIdParams } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

export const GET = apiHandler({ params: JobIdParams }, async ({ actor, params, services }) => ({
  body: await services.jobs.get(actor, params.id),
}));
