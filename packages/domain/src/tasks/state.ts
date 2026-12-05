import { defineStateMachine } from '../shared/state-machine';

export const TASK_STATES = [
  'PROPOSED',
  'OPEN',
  'ASSIGNED',
  'IN_PROGRESS',
  'IN_REVIEW',
  'ACCEPTED',
  'CHANGES_REQUESTED',
  'CLOSED',
  'DEFERRED',
] as const;
export type TaskState = (typeof TASK_STATES)[number];

/** IMPLEMENTATION_PLAN P2.2. ACCEPTED is final; closed and deferred tasks can be reopened. */
export const taskStateMachine = defineStateMachine<TaskState>('task', {
  PROPOSED: ['OPEN', 'CLOSED', 'DEFERRED'],
  OPEN: ['ASSIGNED', 'IN_PROGRESS', 'CLOSED', 'DEFERRED'],
  ASSIGNED: ['IN_PROGRESS', 'OPEN', 'CLOSED'],
  IN_PROGRESS: ['IN_REVIEW', 'OPEN', 'CLOSED'],
  IN_REVIEW: ['ACCEPTED', 'CHANGES_REQUESTED', 'CLOSED'],
  CHANGES_REQUESTED: ['IN_PROGRESS', 'IN_REVIEW', 'CLOSED'],
  ACCEPTED: [],
  CLOSED: ['OPEN'],
  DEFERRED: ['OPEN', 'PROPOSED', 'CLOSED'],
});
