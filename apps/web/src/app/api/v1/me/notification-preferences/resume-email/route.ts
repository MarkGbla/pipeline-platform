import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

/** After a bounce: the user confirms their address works and wants email again. */
export const POST = apiHandler({}, async ({ actor, services }) => ({
  body: await services.notifications.clearSuppression(actor),
}));
