import { IdParams, SubmissionBody } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

/** Hand in work: a link for non-code work, or merged PRs already linked to the task. */
export const POST = apiHandler(
  { params: IdParams, body: SubmissionBody },
  async ({ actor, params, body, services }) => ({
    body: await services.contributions.submit(actor, params.id, body),
  }),
);
