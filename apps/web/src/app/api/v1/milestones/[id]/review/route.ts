import { IdParams, MilestoneReviewBody } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

/** A human funder reviewer decides (the AI recommendation is advisory). */
export const POST = apiHandler(
  { params: IdParams, body: MilestoneReviewBody },
  async ({ actor, params, body, services, meta }) => ({
    body: await services.milestones.review(actor, params.id, body, meta),
  }),
);
