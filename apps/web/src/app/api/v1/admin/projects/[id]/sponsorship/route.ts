import { IdParams, SponsorshipBody } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

/** Admin + step-up: turn owner-sponsored rewards on or off for a project (audited with the reason). */
export const POST = apiHandler(
  { params: IdParams, body: SponsorshipBody },
  async ({ actor, params, body, services, meta }) => ({
    body: await services.rewards.setSponsorship(actor, params.id, body.enabled, body.reason, meta),
  }),
);
