import { IdParams, TaskTransitionBody } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

/** Accept a proposal, reject, defer, reopen or review work. */
export const POST = apiHandler(
  { params: IdParams, body: TaskTransitionBody },
  async ({ actor, params, body, services, meta }) => ({
    body: await services.tasks.transition(actor, params.id, body.to, body.note, meta),
  }),
);
