import type { Actor } from '../shared/actor';
import { CAPABILITIES, type Capability } from './capabilities';
import { PERMISSION_MATRIX, type Persona } from './matrix';

export type ProjectRole = 'OWNER' | 'MAINTAINER' | 'COLLABORATOR';
export type OrgRole = 'OWNER' | 'ADMIN' | 'MEMBER' | 'FUNDING_APPROVER';

/** What a check needs to know about the target. Services load it; the resolver stays pure. */
export type AuthzContext = {
  project?: { members: readonly { userId: string; role: ProjectRole }[] };
  org?: { members: readonly { userId: string; role: OrgRole }[] };
  /** The actor's own funder memberships, when the capability concerns funding. */
  funderOrgs?: readonly { verified: boolean; role: OrgRole }[];
  /** A live scoped-access grant for this admin and this resource (P1.2). */
  accessGrant?: { expiresAt: Date };
  now?: Date;
};

const ORG_RULES: Partial<Record<Capability, readonly OrgRole[]>> = {
  'org.manageMembers': ['OWNER', 'ADMIN'],
  'org.update': ['OWNER', 'ADMIN'],
};
const FUNDER_ROLES: readonly OrgRole[] = ['OWNER', 'ADMIN', 'FUNDING_APPROVER'];

/** Agents can never approve, pay, admit, certify, submit or change membership, whatever their allowlist says. */
const NEVER_FOR_AGENTS: ReadonlySet<Capability> = new Set([
  'admission.decide',
  'sponsorship.toggle',
  'project.submit',
  'project.manageMembers',
  'project.moderate',
  'funding.propose',
  'org.manageMembers',
]);

export function personasOf(actor: Actor, ctx: AuthzContext): Set<Persona> {
  const out = new Set<Persona>(['public']);
  if (actor.kind !== 'user') return out;
  out.add('contributor');
  const role = ctx.project?.members.find((m) => m.userId === actor.userId)?.role;
  if (role === 'OWNER' || role === 'MAINTAINER') out.add('projectMaintainer');
  if (ctx.funderOrgs?.some((o) => o.verified && FUNDER_ROLES.includes(o.role))) out.add('verifiedFunder');
  if (actor.platformRoles.includes('ADMIN')) out.add('admin');
  return out;
}

export function can(actor: Actor, capability: Capability, ctx: AuthzContext = {}): boolean {
  const now = ctx.now ?? new Date();
  if (actor.kind === 'system') return true;
  if (actor.kind === 'agent')
    return actor.capabilities.includes(capability) && !NEVER_FOR_AGENTS.has(capability);

  const orgRoles = ORG_RULES[capability];
  if (orgRoles && actor.kind === 'user') {
    const role = ctx.org?.members.find((m) => m.userId === actor.userId)?.role;
    if (role && orgRoles.includes(role)) return true;
  }

  const stepUp = actor.kind === 'user' && !!actor.elevatedUntil && actor.elevatedUntil > now;
  const grant = !!ctx.accessGrant && ctx.accessGrant.expiresAt > now;
  const cells = PERMISSION_MATRIX[capability];
  for (const persona of personasOf(actor, ctx)) {
    const cell = cells[persona];
    if (cell === 'allow') return true;
    if (cell === 'stepup' && stepUp) return true;
    if (cell === 'audited' && stepUp && grant) return true;
  }
  return false;
}

export const capabilitiesOf = (actor: Actor, ctx: AuthzContext = {}): Capability[] =>
  CAPABILITIES.filter((c) => can(actor, c, ctx));
