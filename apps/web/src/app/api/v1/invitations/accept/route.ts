import { AcceptInvitationBody } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

export const POST = apiHandler({ body: AcceptInvitationBody }, async ({ actor, body, services, meta }) => ({
  body: await services.invitations.accept(actor, body.token, meta),
}));
