import { OrgInvitationParams } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

export const DELETE = apiHandler(
  { params: OrgInvitationParams },
  async ({ actor, params, services, meta }) => {
    await services.organizations.revokeInvitation(actor, params.id, params.invitationId, meta);
    return { status: 204 };
  },
);
