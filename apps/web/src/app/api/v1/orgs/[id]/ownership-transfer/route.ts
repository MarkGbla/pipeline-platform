import { IdParams, TransferBody } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

export const POST = apiHandler(
  { params: IdParams, body: TransferBody },
  async ({ actor, params, body, services, meta }) => ({
    status: 202,
    body: await services.organizations.startOwnershipTransfer(actor, params.id, body.toUserId, meta),
  }),
);
