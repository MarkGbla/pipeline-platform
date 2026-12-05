import { AssistantAskBody, IdParams } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

/** My private assistant thread for this project (poll while a reply is PENDING). */
export const GET = apiHandler({ params: IdParams }, async ({ actor, params, services }) => ({
  body: await services.assistant.thread(actor, params.id),
}));

export const POST = apiHandler(
  { params: IdParams, body: AssistantAskBody },
  async ({ actor, params, body, services }) => ({
    status: 202,
    body: await services.assistant.ask(actor, params.id, body.text),
  }),
);
