import { SummaryRequestBody } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

/** Phase 0 reference flow: returns 202 + job id; poll GET /api/v1/jobs/:id. */
export const POST = apiHandler(
  { body: SummaryRequestBody },
  async ({ actor, body, services, correlationId }) => ({
    status: 202,
    body: await services.summaries.request(actor, body.text, correlationId),
  }),
);
