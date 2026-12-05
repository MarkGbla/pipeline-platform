import { describe, expect, it } from 'vitest';
import type { Actor } from '../shared/actor';
import { CAPABILITIES } from './capabilities';
import { authorize } from './guard';
import { PERMISSION_MATRIX, PERSONAS, type Cell, type Persona } from './matrix';
import { can, type AuthzContext } from './resolve';

const NOW = new Date('2026-12-04T12:00:00Z');
const LATER = new Date('2026-12-04T12:10:00Z');
const EARLIER = new Date('2026-12-04T11:50:00Z');

// One fixture per persona, each holding *only* that persona (plus public/contributor, which every user has).
const fixtures: Record<Persona, { actor: Actor; ctx: AuthzContext }> = {
  public: { actor: { kind: 'anonymous' }, ctx: {} },
  contributor: { actor: { kind: 'user', userId: 'c', platformRoles: [] }, ctx: {} },
  projectMaintainer: {
    actor: { kind: 'user', userId: 'm', platformRoles: [] },
    ctx: { project: { members: [{ userId: 'm', role: 'MAINTAINER' }] } },
  },
  verifiedFunder: {
    actor: { kind: 'user', userId: 'f', platformRoles: [] },
    ctx: { funderOrgs: [{ verified: true, role: 'FUNDING_APPROVER' }] },
  },
  admin: { actor: { kind: 'user', userId: 'a', platformRoles: ['ADMIN'], elevatedUntil: LATER }, ctx: {} },
};

/** PRD §4, transcribed by hand. Changing the matrix without changing this table fails the test. */
const PRD: Record<string, [Cell, Cell, Cell, Cell, Cell]> = {
  'project.browse': ['allow', 'allow', 'allow', 'allow', 'allow'],
  'project.register': ['deny', 'allow', 'allow', 'allow', 'allow'],
  'project.edit': ['deny', 'deny', 'allow', 'deny', 'audited'],
  'project.authorizeGitHub': ['deny', 'deny', 'allow', 'deny', 'audited'],
  'project.viewPrivate': ['deny', 'deny', 'allow', 'deny', 'audited'],
  'task.request': ['deny', 'allow', 'allow', 'deny', 'allow'],
  'funding.propose': ['deny', 'deny', 'deny', 'allow', 'allow'],
  'funding.review': ['deny', 'deny', 'allow', 'deny', 'allow'],
  'sponsorship.toggle': ['deny', 'deny', 'deny', 'deny', 'stepup'],
  'admission.decide': ['deny', 'deny', 'deny', 'deny', 'stepup'],
  'application.prepare': ['deny', 'deny', 'allow', 'deny', 'deny'],
  'application.support': ['deny', 'deny', 'allow', 'deny', 'allow'],
};

describe('PRD §4 permission matrix', () => {
  it.each(Object.entries(PRD))('%s matches the PRD', (cap, cells) => {
    expect(PERSONAS.map((p) => PERMISSION_MATRIX[cap as keyof typeof PERMISSION_MATRIX][p])).toEqual(cells);
  });

  // Every cell of the data matrix, evaluated through the resolver.
  const cases = CAPABILITIES.flatMap((cap) =>
    PERSONAS.map((p) => [cap, p, PERMISSION_MATRIX[cap][p]] as const),
  );
  it.each(cases)('%s × %s = %s', (cap, persona, cell) => {
    const { actor, ctx } = fixtures[persona];
    const grant = { ...ctx, accessGrant: { expiresAt: LATER }, now: NOW };
    // Contributor-level allows are inherited by every signed-in persona; only test what this persona adds.
    const inherited =
      persona !== 'public' && persona !== 'contributor' && PERMISSION_MATRIX[cap].contributor === 'allow';
    const expected = cell === 'allow' || cell === 'stepup' || cell === 'audited' || inherited;
    expect(can(actor, cap, grant)).toBe(expected);
    if (cell === 'audited') expect(can(actor, cap, { ...ctx, now: NOW })).toBe(false); // grant required
  });
});

describe('scoping and safety rules', () => {
  const admin = (elevatedUntil?: Date): Actor => ({
    kind: 'user',
    userId: 'a',
    platformRoles: ['ADMIN'],
    elevatedUntil,
  });

  it('a maintainer of another project gets nothing on this one', () => {
    const ctx = { project: { members: [{ userId: 'someone-else', role: 'OWNER' as const }] } };
    expect(can(fixtures.projectMaintainer.actor, 'project.edit', ctx)).toBe(false);
  });

  it('collaborators cannot edit or see private data', () => {
    const ctx = { project: { members: [{ userId: 'c', role: 'COLLABORATOR' as const }] } };
    expect(can(fixtures.contributor.actor, 'project.edit', ctx)).toBe(false);
    expect(can(fixtures.contributor.actor, 'project.viewPrivate', ctx)).toBe(false);
  });

  it('unverified funders cannot propose funding', () => {
    const actor = fixtures.verifiedFunder.actor;
    expect(can(actor, 'funding.propose', { funderOrgs: [{ verified: false, role: 'OWNER' }] })).toBe(false);
  });

  it('admin powers need a live step-up, and audited access also needs a live grant', () => {
    expect(can(admin(), 'admission.decide', { now: NOW })).toBe(false);
    expect(can(admin(EARLIER), 'admission.decide', { now: NOW })).toBe(false);
    expect(can(admin(LATER), 'admission.decide', { now: NOW })).toBe(true);
    expect(can(admin(LATER), 'project.viewPrivate', { now: NOW, accessGrant: { expiresAt: EARLIER } })).toBe(
      false,
    );
  });

  it('tells an admin what is missing', () => {
    expect(() => authorize(admin(), 'admission.decide', { now: NOW })).toThrow('auth.step_up_required');
    expect(() => authorize(admin(LATER), 'project.viewPrivate', { now: NOW })).toThrow(
      'auth.access_grant_required',
    );
  });

  it('hides private resources from outsiders as not found', () => {
    expect(() =>
      authorize(fixtures.contributor.actor, 'project.viewPrivate', {}, { hideAs: 'not_found' }),
    ).toThrow('resource.not_found');
  });

  it('organization roles are separate from platform admin', () => {
    const ctx = { org: { members: [{ userId: 'o', role: 'ADMIN' as const }] } };
    expect(can({ kind: 'user', userId: 'o', platformRoles: [] }, 'org.manageMembers', ctx)).toBe(true);
    expect(can({ kind: 'user', userId: 'x', platformRoles: [] }, 'org.manageMembers', ctx)).toBe(false);
    expect(can(admin(LATER), 'org.manageMembers', { now: NOW })).toBe(false);
  });

  it('agents never get decision capabilities, even if allowlisted', () => {
    const agent: Actor = {
      kind: 'agent',
      agentName: 'compliance',
      capabilities: ['admission.decide', 'project.browse'],
    };
    expect(can(agent, 'admission.decide')).toBe(false);
    expect(can(agent, 'project.browse')).toBe(true);
    expect(can(agent, 'project.edit')).toBe(false);
  });
});
