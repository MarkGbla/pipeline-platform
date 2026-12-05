import { IdParams } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

/** Owner dashboard data: current run, previous run, history, answers, overrides, repository health. */
export const GET = apiHandler({ params: IdParams }, async ({ actor, params, services }) => ({
  body: await services.assessment.dashboard(actor, params.id),
}));
