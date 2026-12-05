import { RunParams } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

export const GET = apiHandler({ params: RunParams }, async ({ actor, params, services }) => ({
  body: await services.assessment.getRun(actor, params.id, params.runId),
}));
