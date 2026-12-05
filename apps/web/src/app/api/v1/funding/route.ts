import { FundingInterestBody } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

/** A verified funder expresses interest in a project. */
export const POST = apiHandler({ body: FundingInterestBody }, async ({ actor, body, services, meta }) => ({
  status: 201,
  body: await services.funding.expressInterest(actor, body, meta),
}));
