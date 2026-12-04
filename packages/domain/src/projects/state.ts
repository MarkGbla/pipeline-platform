import { defineStateMachine } from '../shared/state-machine';

export const PROJECT_STATES = [
  'DRAFT',
  'SUBMITTED',
  'SCREENING',
  'UNDER_REVIEW',
  'CHANGES_REQUESTED',
  'APPROVED',
  'REJECTED',
  'SUSPENDED',
  'ARCHIVED',
] as const;
export type ProjectState = (typeof PROJECT_STATES)[number];

/** IMPLEMENTATION_PLAN P1.4. Suspension can be lifted (back to APPROVED); archive is final. */
export const projectStateMachine = defineStateMachine<ProjectState>('project', {
  DRAFT: ['SUBMITTED'],
  SUBMITTED: ['SCREENING'],
  SCREENING: ['UNDER_REVIEW'],
  UNDER_REVIEW: ['APPROVED', 'CHANGES_REQUESTED', 'REJECTED'],
  CHANGES_REQUESTED: ['SUBMITTED'],
  APPROVED: ['SUSPENDED', 'ARCHIVED'],
  REJECTED: [],
  SUSPENDED: ['APPROVED', 'ARCHIVED'],
  ARCHIVED: [],
});

export const EDITABLE_STATES: readonly ProjectState[] = ['DRAFT', 'CHANGES_REQUESTED'];
