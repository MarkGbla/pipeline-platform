import { IdParams } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

/** Manual reassessment (cooldown + daily quota). Poll the returned run. */
export const POST = apiHandler({ params: IdParams }, async ({ actor, params, services, meta }) => ({
  status: 202,
  body: await services.assessment.requestReassessment(actor, params.id, meta),
}));
