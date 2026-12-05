import type { UnitOfWork } from '@pipeline/db';
import type { OrganizationService } from '../orgs/organization.service';
import type { Tokens } from '../ports/security';
import type { Actor } from '../shared/actor';
import { NotFoundError } from '../shared/errors';
import type { RequestMeta } from '../shared/request-meta';
import type { ProjectService } from './project.service';

/** One accept endpoint for both kinds of invitation. */
export function createInvitationService(d: {
  uow: UnitOfWork;
  tokens: Tokens;
  organizations: OrganizationService;
  projects: ProjectService;
}) {
  return {
    async accept(actor: Actor, token: string, meta?: RequestMeta) {
      const inv = await d.uow.read.invitations.findByTokenHash(d.tokens.hash(token));
      if (!inv) throw new NotFoundError('invitation.not_found');
      return inv.targetType === 'PROJECT'
        ? { kind: 'project' as const, ...(await d.projects.acceptInvitation(actor, token, meta)) }
        : { kind: 'organization' as const, ...(await d.organizations.acceptInvitation(actor, token, meta)) };
    },
  };
}
export type InvitationService = ReturnType<typeof createInvitationService>;
