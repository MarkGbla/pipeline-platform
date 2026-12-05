import { IdParams } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

/** Publish the task as a GitHub issue (owner opt-in required). 202: the worker creates it. */
export const POST = apiHandler({ params: IdParams }, async ({ actor, params, services, meta }) => {
  const r = await services.tasks.publishIssue(actor, params.id, meta);
  return { status: r.status === 'queued' ? 202 : 200, body: r };
});
