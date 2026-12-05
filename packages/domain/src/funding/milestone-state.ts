import { defineStateMachine } from '../shared/state-machine';

export type MilestoneState =
  'PLANNED' | 'IN_PROGRESS' | 'EVIDENCE_SUBMITTED' | 'UNDER_REVIEW' | 'APPROVED' | 'CHANGES_REQUESTED';

/** P3.4. Payment status is a separate field: approval never implies a payment was made. */
export const milestoneStateMachine = defineStateMachine<MilestoneState>('milestone', {
  PLANNED: ['IN_PROGRESS'],
  IN_PROGRESS: ['EVIDENCE_SUBMITTED'],
  EVIDENCE_SUBMITTED: ['UNDER_REVIEW'],
  UNDER_REVIEW: ['APPROVED', 'CHANGES_REQUESTED'],
  CHANGES_REQUESTED: ['IN_PROGRESS', 'EVIDENCE_SUBMITTED'],
  APPROVED: [],
});
