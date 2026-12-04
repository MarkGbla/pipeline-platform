import { AttestationBody, IdParams } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

export const POST = apiHandler(
  { params: IdParams, body: AttestationBody },
  async ({ actor, params, body, services, meta }) => ({
    status: 201,
    body: await services.projects.attest(actor, params.id, body.textVersion, meta),
  }),
);
