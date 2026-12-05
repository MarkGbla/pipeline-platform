import { MarkReadBody } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

export const POST = apiHandler({ body: MarkReadBody }, async ({ actor, body, services }) => ({
  body: await services.notifications.markRead(actor, 'all' in body ? 'all' : body.ids),
}));
