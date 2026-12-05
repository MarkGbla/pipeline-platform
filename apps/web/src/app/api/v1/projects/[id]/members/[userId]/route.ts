import { ProjectMemberParams, ProjectRoleBody } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

export const PATCH = apiHandler(
  { params: ProjectMemberParams, body: ProjectRoleBody },
  async ({ actor, params, body, services, meta }) => {
    await services.projects.changeMemberRole(actor, params.id, params.userId, body.role, meta);
    return { status: 204 };
  },
);

export const DELETE = apiHandler(
  { params: ProjectMemberParams },
  async ({ actor, params, services, meta }) => {
    await services.projects.removeMember(actor, params.id, params.userId, meta);
    return { status: 204 };
  },
);
