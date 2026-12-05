import { IdParams, IssuePublishingBody } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

export const GET = apiHandler({ params: IdParams }, async ({ actor, params, services }) => ({
  body: await services.tasks.issuePublishing(actor, params.id),
}));

/** Owner only: opt in or out of publishing tasks as GitHub issues. */
export const PUT = apiHandler(
  { params: IdParams, body: IssuePublishingBody },
  async ({ actor, params, body, services, meta }) => ({
    body: await services.tasks.setIssuePublishing(actor, params.id, body.enabled, meta),
  }),
);
