import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

export const GET = apiHandler({}, async ({ actor, services }) => ({
  body: await services.identity.listSessions(actor),
}));
