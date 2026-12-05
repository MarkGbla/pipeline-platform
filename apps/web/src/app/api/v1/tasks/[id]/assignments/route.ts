import { AssignmentRequestBody, IdParams } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

/** Ask to work on an open task. */
export const POST = apiHandler(
  { params: IdParams, body: AssignmentRequestBody },
  async ({ actor, params, body, services, meta }) => ({
    status: 201,
    body: await services.contributions.requestAssignment(actor, params.id, body.message, meta),
  }),
);
