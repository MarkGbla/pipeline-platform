import { IdParams, OrgInviteBody } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

export const GET = apiHandler({ params: IdParams }, async ({ actor, params, services }) => ({
  body: await services.organizations.listInvitations(actor, params.id),
}));

export const POST = apiHandler(
  { params: IdParams, body: OrgInviteBody },
  async ({ actor, params, body, services, meta }) => ({
    status: 201,
    body: await services.organizations.invite(actor, params.id, body.email, body.role, meta),
  }),
);
