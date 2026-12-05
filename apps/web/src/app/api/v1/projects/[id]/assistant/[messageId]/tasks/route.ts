import { AssistantProposeBody } from '@pipeline/contracts';
import { z } from 'zod';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

const Params = z.object({ id: z.uuid(), messageId: z.uuid() });

/** Add one of the answer's proposed tasks to the roadmap as PROPOSED. */
export const POST = apiHandler(
  { params: Params, body: AssistantProposeBody },
  async ({ actor, params, body, services }) => ({
    status: 201,
    body: await services.assistant.proposeTask(actor, params.id, params.messageId, body.index),
  }),
);
