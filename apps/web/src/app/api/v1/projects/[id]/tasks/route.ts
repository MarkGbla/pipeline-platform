import { IdParams, TaskCreateBody, TaskListQuery } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

/** The project's roadmap (project team only). */
export const GET = apiHandler(
  { params: IdParams, query: TaskListQuery },
  async ({ actor, params, query, services }) => ({
    body: await services.tasks.list(actor, params.id, query),
  }),
);

/** A maintainer-written task (starts OPEN). */
export const POST = apiHandler(
  { params: IdParams, body: TaskCreateBody },
  async ({ actor, params, body, services, meta }) => ({
    status: 201,
    body: await services.tasks.create(actor, params.id, body, meta),
  }),
);
