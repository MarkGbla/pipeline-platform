import { IdParams, MilestoneEvidenceBody } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

export const POST = apiHandler(
  { params: IdParams, body: MilestoneEvidenceBody },
  async ({ actor, params, body, services, meta }) => ({
    status: 201,
    body: await services.milestones.submitEvidence(actor, params.id, body, meta),
  }),
);
