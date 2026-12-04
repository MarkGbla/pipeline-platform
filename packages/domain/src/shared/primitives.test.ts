import { describe, expect, it } from 'vitest';
import { ANONYMOUS, type Actor } from './actor';
import { ConflictError, ForbiddenError, NotFoundError, UnauthenticatedError } from './errors';
import { assertCan, definePolicy } from './policy';
import { assertTransition, canTransition, defineStateMachine } from './state-machine';

const owner: Actor = { kind: 'user', userId: 'u1', platformRoles: [] };
const other: Actor = { kind: 'user', userId: 'u2', platformRoles: [] };
definePolicy<{ ownerId: string }>('test.edit', (a, r) => a.kind === 'user' && a.userId === r.ownerId);

describe('assertCan', () => {
  const res = { ownerId: 'u1' };
  it('allows when the policy passes', () => expect(() => assertCan(owner, 'test.edit', res)).not.toThrow());
  it('forbids another user', () => expect(() => assertCan(other, 'test.edit', res)).toThrow(ForbiddenError));
  it('asks anonymous actors to authenticate', () =>
    expect(() => assertCan(ANONYMOUS, 'test.edit', res)).toThrow(UnauthenticatedError));
  it('hides private resources as not-found', () =>
    expect(() => assertCan(other, 'test.edit', res, { hideAs: 'not_found' })).toThrow(NotFoundError));
  it('fails closed on an unknown capability', () =>
    expect(() => assertCan(owner, 'nope', res)).toThrow(/no policy/));
  it('refuses duplicate policy definitions', () =>
    expect(() => definePolicy('test.edit', () => true)).toThrow());
});

describe('state machine', () => {
  const m = defineStateMachine<'DRAFT' | 'SUBMITTED' | 'APPROVED'>('project', {
    DRAFT: ['SUBMITTED'],
    SUBMITTED: ['APPROVED'],
    APPROVED: [],
  });
  it('allows legal transitions', () => {
    expect(canTransition(m, 'DRAFT', 'SUBMITTED')).toBe(true);
    expect(() => assertTransition(m, 'SUBMITTED', 'APPROVED')).not.toThrow();
  });
  it('rejects illegal transitions with a stable code', () => {
    expect(() => assertTransition(m, 'DRAFT', 'APPROVED')).toThrow(ConflictError);
    try {
      assertTransition(m, 'DRAFT', 'APPROVED');
    } catch (e) {
      expect((e as ConflictError).code).toBe('project.invalid_transition');
    }
  });
});
