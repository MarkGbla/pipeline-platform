import { FundingApproveBody, IdParams } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

/** Approve the latest version; the body names the exact hash the approver reviewed. */
export const POST = apiHandler(
  { params: IdParams, body: FundingApproveBody },
  async ({ actor, params, body, services, meta }) => ({
    body: await services.funding.approve(actor, params.id, body, meta),
  }),
);
