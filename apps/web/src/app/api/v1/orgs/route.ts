import { OrgCreateBody } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

export const GET = apiHandler({}, async ({ actor, services }) => ({
  body: await services.organizations.listMine(actor),
}));

export const POST = apiHandler({ body: OrgCreateBody }, async ({ actor, body, services, meta }) => ({
  status: 201,
  body: await services.organizations.create(actor, body, meta),
}));
