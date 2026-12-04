import { IdParams } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

export const DELETE = apiHandler({ params: IdParams }, async ({ actor, params, services, meta }) => {
  await services.identity.revokeSession(actor, params.id, meta);
  return { status: 204 };
});
