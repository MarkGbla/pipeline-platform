import { IdParams, OverrideBody } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

export const POST = apiHandler(
  { params: IdParams, body: OverrideBody },
  async ({ actor, params, body, services, meta }) => {
    await services.assessment.override(actor, params.id, body.status, body.rationale, body.evidenceIds, meta);
    return { status: 204 };
  },
);
