import { describe, expect, it } from 'vitest';
import { canTransition } from '../shared/state-machine';
import { ARCHIVABLE_STATES, PROJECT_STATES, projectStateMachine, type ProjectState } from './state';

const LEGAL: [ProjectState, ProjectState][] = [
  ['DRAFT', 'SUBMITTED'],
  ['SUBMITTED', 'SCREENING'],
  ['SCREENING', 'UNDER_REVIEW'],
  ['UNDER_REVIEW', 'APPROVED'],
  ['UNDER_REVIEW', 'CHANGES_REQUESTED'],
  ['UNDER_REVIEW', 'REJECTED'],
  ['CHANGES_REQUESTED', 'SUBMITTED'],
  ['APPROVED', 'SUSPENDED'],
  ['SUSPENDED', 'APPROVED'],
  ...ARCHIVABLE_STATES.flatMap((s): [ProjectState, ProjectState][] => [
    [s, 'ARCHIVED'],
    ['ARCHIVED', s],
  ]),
];

describe('project state machine', () => {
  const all = PROJECT_STATES.flatMap((from) => PROJECT_STATES.map((to) => [from, to] as const));
  it.each(all)('%s → %s', (from, to) => {
    const legal = LEGAL.some(([f, t]) => f === from && t === to);
    expect(canTransition(projectStateMachine, from, to)).toBe(legal);
  });
  it('never approves without review, leaves REJECTED only to archive, never archives mid-screening', () => {
    expect(canTransition(projectStateMachine, 'SUBMITTED', 'APPROVED')).toBe(false);
    expect(canTransition(projectStateMachine, 'SCREENING', 'REJECTED')).toBe(false); // screening never auto-rejects
    expect(projectStateMachine.transitions.REJECTED).toEqual(['ARCHIVED']);
    expect(canTransition(projectStateMachine, 'SUBMITTED', 'ARCHIVED')).toBe(false);
    expect(canTransition(projectStateMachine, 'SCREENING', 'ARCHIVED')).toBe(false);
  });
});
