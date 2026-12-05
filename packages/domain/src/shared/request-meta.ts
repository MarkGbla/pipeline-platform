import type { NewAuditEvent } from '@pipeline/db';
import type { Actor } from './actor';

/** Request facts services record in audit events. The IP is hashed by the web layer, never stored raw. */
export type RequestMeta = { correlationId?: string; ipHash?: string; userAgent?: string };

/** The actor columns of an audit event. */
export function auditActor(actor: Actor): Pick<NewAuditEvent, 'actorKind' | 'actorUserId' | 'agentName'> {
  switch (actor.kind) {
    case 'user':
      return { actorKind: 'USER', actorUserId: actor.userId };
    case 'agent':
      return { actorKind: 'AGENT', agentName: actor.agentName, actorUserId: actor.onBehalfOfUserId };
    default:
      return { actorKind: 'SYSTEM' };
  }
}
export const auditMeta = (m: RequestMeta = {}) => ({
  correlationId: m.correlationId,
  ipHash: m.ipHash,
  userAgent: m.userAgent,
});
