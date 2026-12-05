import { ProjectInvitationParams } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

export const DELETE = apiHandler(
  { params: ProjectInvitationParams },
  async ({ actor, params, services, meta }) => {
    await services.projects.revokeInvitation(actor, params.id, params.invitationId, meta);
    return { status: 204 };
  },
);
