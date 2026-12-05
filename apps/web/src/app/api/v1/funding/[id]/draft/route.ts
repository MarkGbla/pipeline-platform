import { FundingDraftBody, IdParams } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

/** The latest milestone draft (poll while PENDING). */
export const GET = apiHandler({ params: IdParams }, async ({ actor, params, services }) => ({
  body: await services.funding.latestDraft(actor, params.id),
}));

/** Ask the Funding Agent to draft milestones for a total. Never creates an agreement version. */
export const POST = apiHandler(
  { params: IdParams, body: FundingDraftBody },
  async ({ actor, params, body, services }) => ({
    status: 202,
    body: await services.funding.requestDraft(actor, params.id, body),
  }),
);
