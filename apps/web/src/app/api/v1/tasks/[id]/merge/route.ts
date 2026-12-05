import { IdParams, TaskMergeBody } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

/** Merge this task into another task of the same project as a duplicate. */
export const POST = apiHandler(
  { params: IdParams, body: TaskMergeBody },
  async ({ actor, params, body, services, meta }) => ({
    body: await services.tasks.merge(actor, params.id, body.intoTaskId, meta),
  }),
);
