import { IdParams, ProjectInviteBody } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

export const POST = apiHandler(
  { params: IdParams, body: ProjectInviteBody },
  async ({ actor, params, body, services, meta }) => ({
    status: 201,
    body: await services.projects.inviteMember(actor, params.id, body.email, body.role, meta),
  }),
);
