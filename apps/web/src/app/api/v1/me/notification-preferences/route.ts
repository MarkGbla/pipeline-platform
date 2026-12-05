import { NotificationPreferenceBody } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

export const GET = apiHandler({}, async ({ actor, services }) => ({
  body: await services.notifications.preferences(actor),
}));

export const PUT = apiHandler({ body: NotificationPreferenceBody }, async ({ actor, body, services }) => {
  const { type, ...p } = body;
  return { body: await services.notifications.setPreference(actor, type, p) };
});
