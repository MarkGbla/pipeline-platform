import { NotificationsQuery } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

export const GET = apiHandler({ query: NotificationsQuery }, async ({ actor, query, services }) => ({
  body: await services.notifications.inbox(actor, query.before),
}));
