import { IdParams, TaskUpdateBody } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

export const GET = apiHandler({ params: IdParams }, async ({ actor, params, services }) => ({
  body: await services.tasks.get(actor, params.id),
}));

/** Edit (optimistic on `revision`). */
export const PATCH = apiHandler(
  { params: IdParams, body: TaskUpdateBody },
  async ({ actor, params, body, services, meta }) => {
    const { revision, ...fields } = body;
    return { body: await services.tasks.update(actor, params.id, revision, fields, meta) };
  },
);
