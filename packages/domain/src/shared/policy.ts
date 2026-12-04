import type { Actor } from './actor';
import { ForbiddenError, NotFoundError, UnauthenticatedError } from './errors';

/** A policy decides whether `actor` may perform `capability` on `resource`. Registered per module. */
export type Policy<R = unknown> = (actor: Actor, resource: R) => boolean;

const policies = new Map<string, Policy<never>>();

export function definePolicy<R>(capability: string, policy: Policy<R>): void {
  if (policies.has(capability)) throw new Error(`policy already defined: ${capability}`);
  policies.set(capability, policy as Policy<never>);
}

/**
 * Throws unless allowed. `hideAs: 'not_found'` makes a denial on a private resource indistinguishable
 * from a missing record, so it leaks no metadata (IMPLEMENTATION_PLAN.md §3.3 rule 5).
 */
export function assertCan<R>(
  actor: Actor,
  capability: string,
  resource: R,
  opts: { hideAs?: 'not_found'; notFoundCode?: string } = {},
): void {
  const policy = policies.get(capability) as Policy<R> | undefined;
  if (!policy) throw new Error(`no policy for capability: ${capability}`); // fail closed
  if (policy(actor, resource)) return;
  if (opts.hideAs === 'not_found') throw new NotFoundError(opts.notFoundCode ?? 'resource.not_found');
  if (actor.kind === 'anonymous') throw new UnauthenticatedError();
  throw new ForbiddenError(`${capability}.forbidden`);
}
