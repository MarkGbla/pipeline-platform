import { JobIdParams, JobReviewBody } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

/** Human checkpoint: approve or reject the AI draft of a suspended workflow. */
export const POST = apiHandler(
  { params: JobIdParams, body: JobReviewBody },
  async ({ actor, params, body, services, correlationId }) => {
    await services.summaries.requestResume(actor, params.id, body.approved, correlationId);
    return { status: 202, body: { ok: true } };
  },
);
