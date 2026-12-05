import { IdParams, ReportDecisionBody } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

export const POST = apiHandler(
  { params: IdParams, body: ReportDecisionBody },
  async ({ actor, params, body, services, meta }) => ({
    body: await services.moderation.decideReport(actor, params.id, body, meta),
  }),
);
