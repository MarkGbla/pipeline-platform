import { describe, expect, it } from 'vitest';
import { canTransition } from '../shared/state-machine';
import { TASK_STATES, taskStateMachine as m, type TaskState } from './state';

const allowed: [TaskState, TaskState][] = Object.entries(m.transitions).flatMap(([from, tos]) =>
  (tos as TaskState[]).map((to) => [from as TaskState, to] as [TaskState, TaskState]),
);

describe('task state machine', () => {
  it('allows exactly the listed transitions', () => {
    for (const from of TASK_STATES)
      for (const to of TASK_STATES)
        expect(canTransition(m, from, to), `${from} → ${to}`).toBe(
          allowed.some(([f, t]) => f === from && t === to),
        );
  });
  it('AI proposals need a maintainer to open them; acceptance is final and only from review', () => {
    expect(canTransition(m, 'PROPOSED', 'IN_PROGRESS')).toBe(false);
    expect(TASK_STATES.filter((s) => canTransition(m, s, 'ACCEPTED'))).toEqual(['IN_REVIEW']);
    expect(m.transitions.ACCEPTED).toEqual([]);
  });
});
