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

/** Every state an owner or admin can archive from (not mid-screening), and so the states a restore returns to. */
export const ARCHIVABLE_STATES = [
  'DRAFT',
  'CHANGES_REQUESTED',
  'UNDER_REVIEW',
  'APPROVED',
  'REJECTED',
  'SUSPENDED',
] as const satisfies readonly ProjectState[];

/**
 * IMPLEMENTATION_PLAN P1.4. Suspension can be lifted (back to APPROVED). Archive is reversible: a restore returns to
 * the state the project was archived from (the service enforces which one, and who may restore).
 */
export const projectStateMachine = defineStateMachine<ProjectState>('project', {
  DRAFT: ['SUBMITTED', 'ARCHIVED'],
  SUBMITTED: ['SCREENING'],
  SCREENING: ['UNDER_REVIEW'],
  UNDER_REVIEW: ['APPROVED', 'CHANGES_REQUESTED', 'REJECTED', 'ARCHIVED'],
  CHANGES_REQUESTED: ['SUBMITTED', 'ARCHIVED'],
  APPROVED: ['SUSPENDED', 'ARCHIVED'],
  REJECTED: ['ARCHIVED'],
  SUSPENDED: ['APPROVED', 'ARCHIVED'],
  ARCHIVED: [...ARCHIVABLE_STATES],
});

export const EDITABLE_STATES: readonly ProjectState[] = ['DRAFT', 'CHANGES_REQUESTED'];
