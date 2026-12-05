import { IdParams, RegistryRevokeBody, RegistryVerifyBody } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

/** Admin + step-up: the registry entry was checked by hand and belongs to this project. */
export const POST = apiHandler(
  { params: IdParams, body: RegistryVerifyBody },
  async ({ actor, params, body, services, meta }) => ({
    status: 201,
    body: await services.externalApplication.verify(actor, params.id, body.url, meta),
  }),
);

export const DELETE = apiHandler(
  { params: IdParams, body: RegistryRevokeBody },
  async ({ actor, params, body, services, meta }) => ({
    body: await services.externalApplication.revoke(actor, params.id, body.reason, meta),
  }),
);
