import { TokenQuery } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

/** RFC 8058 one-click unsubscribe (mail clients POST here). The signed token is the authorization. */
export const POST = apiHandler({ query: TokenQuery }, async ({ query, services }) => ({
  body: await services.notifications.unsubscribe(query.token),
}));
