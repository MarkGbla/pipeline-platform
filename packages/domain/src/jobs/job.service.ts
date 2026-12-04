import type { UnitOfWork } from '@pipeline/db';
import type { Actor } from '../shared/actor';
import { NotFoundError } from '../shared/errors';
import { assertCan } from '../shared/policy';
import './job.policy';

export type JobView = {
  id: string;
  name: string;
  status: string;
  progress: number;
  attempts: number;
  result: unknown;
  error: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export function createJobService({ uow }: { uow: Pick<UnitOfWork, 'read'> }) {
  return {
    /** For UI polling. A job the actor may not see looks exactly like a missing one. */
    async get(actor: Actor, id: string): Promise<JobView> {
      const job = await uow.read.jobs.findById(id);
      if (!job) throw new NotFoundError('job.not_found');
      assertCan(actor, 'job.view', job, { hideAs: 'not_found', notFoundCode: 'job.not_found' });
      const { id: jobId, name, status, progress, attempts, result, error, createdAt, updatedAt } = job;
      return { id: jobId, name, status, progress, attempts, result, error, createdAt, updatedAt };
    },
  };
}
export type JobService = ReturnType<typeof createJobService>;
