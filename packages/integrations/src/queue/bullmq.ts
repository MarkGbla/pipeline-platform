import type { JobQueue } from '@pipeline/domain';
import { Queue, type ConnectionOptions } from 'bullmq';

export const QUEUE_NAME = 'pipeline';

/** BullMQ forbids ':' in custom job ids; dedupe keys use it, so encode them reversibly. */
export const toJobId = (dedupeKey: string) => dedupeKey.replaceAll('%', '%25').replaceAll(':', '%3A');

export const DEFAULT_JOB_OPTIONS = {
  attempts: 5,
  backoff: { type: 'exponential', delay: 2_000 },
  removeOnComplete: { age: 24 * 3600, count: 1000 },
  removeOnFail: { age: 7 * 24 * 3600 }, // kept a week for the admin job monitor
} as const;

export function createBullJobQueue(
  connection: ConnectionOptions,
): JobQueue & { queue: Queue; close(): Promise<void> } {
  const queue = new Queue(QUEUE_NAME, { connection, defaultJobOptions: DEFAULT_JOB_OPTIONS });
  return {
    queue,
    async publish({ name, jobId, data }) {
      await queue.add(name, data, { jobId: toJobId(jobId) });
    },
    close: () => queue.close(),
  };
}
