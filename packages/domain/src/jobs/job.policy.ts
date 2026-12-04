import type { Actor } from '../shared/actor';
import { definePolicy } from '../shared/policy';

export type JobResource = { requestedById: string | null };

/** The requester, platform admins and system actors may read a job's status. */
export const canViewJob = (a: Actor, job: JobResource) =>
  a.kind === 'system' ||
  (a.kind === 'user' && (a.userId === job.requestedById || a.platformRoles.includes('ADMIN')));
definePolicy<JobResource>('job.view', canViewJob);
