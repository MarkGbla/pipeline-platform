import { OrgMemberParams, RoleBody } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

export const PATCH = apiHandler(
  { params: OrgMemberParams, body: RoleBody },
  async ({ actor, params, body, services, meta }) => {
    await services.organizations.changeRole(actor, params.id, params.userId, body.role, meta);
    return { status: 204 };
  },
);

/** Removing yourself is "leave". */
export const DELETE = apiHandler({ params: OrgMemberParams }, async ({ actor, params, services, meta }) => {
  await services.organizations.removeMember(actor, params.id, params.userId, meta);
  return { status: 204 };
});
