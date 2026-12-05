import { IdParams, OrgVerificationBody } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

/** Verification history (org owners and admins). */
export const GET = apiHandler({ params: IdParams }, async ({ actor, params, services }) => ({
  body: await services.orgVerification.status(actor, params.id),
}));

/** Request (or re-request) verification; emails a confirmation link to the official address. */
export const POST = apiHandler(
  { params: IdParams, body: OrgVerificationBody },
  async ({ actor, params, body, services, meta }) => ({
    status: 201,
    body: await services.orgVerification.request(actor, params.id, body, meta),
  }),
);
