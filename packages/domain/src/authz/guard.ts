import type { Actor } from '../shared/actor';
import { ForbiddenError, NotFoundError, UnauthenticatedError } from '../shared/errors';
import type { Capability } from './capabilities';
import { PERMISSION_MATRIX } from './matrix';
import { can, type AuthzContext } from './resolve';

/**
 * Throws unless allowed. `hideAs: 'not_found'` makes a denial on a private resource look exactly like a missing
 * record. An admin who is missing only the step-up or the access grant gets a specific code so the UI can ask.
 */
export function authorize(
  actor: Actor,
  capability: Capability,
  ctx: AuthzContext = {},
  opts: { hideAs?: 'not_found'; notFoundCode?: string } = {},
): void {
  if (can(actor, capability, ctx)) return;
  if (actor.kind === 'user' && actor.platformRoles.includes('ADMIN')) {
    const cell = PERMISSION_MATRIX[capability].admin;
    const now = ctx.now ?? new Date();
    const elevated = !!actor.elevatedUntil && actor.elevatedUntil > now;
    if ((cell === 'stepup' || cell === 'audited') && !elevated)
      throw new ForbiddenError('auth.step_up_required');
    if (cell === 'audited') throw new ForbiddenError('auth.access_grant_required');
  }
  if (opts.hideAs === 'not_found') throw new NotFoundError(opts.notFoundCode ?? 'resource.not_found');
  if (actor.kind === 'anonymous') throw new UnauthenticatedError();
  throw new ForbiddenError(`${capability}.forbidden`);
}
