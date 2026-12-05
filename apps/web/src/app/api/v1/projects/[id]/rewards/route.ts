import { IdParams, SponsorBudgetBody } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

export const GET = apiHandler({ params: IdParams }, async ({ actor, params, services }) => ({
  body: await services.rewards.overview(actor, params.id),
}));

/** The owner's sponsorship budget (only while an admin has enabled sponsorship). */
export const PUT = apiHandler(
  { params: IdParams, body: SponsorBudgetBody },
  async ({ actor, params, body, services, meta }) => ({
    body: await services.rewards.setSponsorBudget(actor, params.id, body, meta),
  }),
);
