import { defineStateMachine } from '../shared/state-machine';

export const FUNDING_STATES = [
  'INTEREST',
  'PROPOSED',
  'NEGOTIATING',
  'AGREED',
  'ACTIVE',
  'COMPLETED',
  'CANCELLED',
] as const;
export type FundingState = (typeof FUNDING_STATES)[number];

/** P3.2. An ACTIVE agreement is amended in place (new version, re-approved, re-activated); it never goes back to NEGOTIATING. */
export const fundingStateMachine = defineStateMachine<FundingState>('funding', {
  INTEREST: ['PROPOSED', 'CANCELLED'],
  PROPOSED: ['NEGOTIATING', 'AGREED', 'CANCELLED'],
  NEGOTIATING: ['AGREED', 'CANCELLED'],
  AGREED: ['ACTIVE', 'NEGOTIATING', 'CANCELLED'],
  ACTIVE: ['COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
});
