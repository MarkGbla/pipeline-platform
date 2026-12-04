import type { DbClient } from '../client';
import type { JobStatus, Prisma } from '../generated/prisma/client';

const jobSelect = {
  id: true,
  queue: true,
  name: true,
  status: true,
  attempts: true,
  progress: true,
  input: true,
  result: true,
  error: true,
  requestedById: true,
  correlationId: true,
  createdAt: true,
  updatedAt: true,
} as const;
export type JobRecordRow = Prisma.JobRecordGetPayload<{ select: typeof jobSelect }>;

const OPEN: JobStatus[] = ['QUEUED', 'RUNNING', 'WAITING_FOR_INPUT'];

export function createJobRecordRepository(db: DbClient) {
  return {
    create: (data: {
      queue: string;
      name: string;
      input?: Prisma.InputJsonValue;
      dedupeKey?: string;
      requestedById?: string;
      correlationId?: string;
    }) => db.jobRecord.create({ data, select: jobSelect }),
    findById: (id: string) => db.jobRecord.findUnique({ where: { id }, select: jobSelect }),
    /** Counts an attempt. Returns false if the job already finished (a redelivered message must do nothing). */
    markRunning: async (id: string) =>
      (
        await db.jobRecord.updateMany({
          where: { id, status: { in: OPEN } },
          data: { status: 'RUNNING', attempts: { increment: 1 } },
        })
      ).count === 1,
    /** Each terminal write applies once: only from an open status. */
    finish: async (
      id: string,
      status: Extract<JobStatus, 'SUCCEEDED' | 'FAILED' | 'WAITING_FOR_INPUT'>,
      data: { result?: Prisma.InputJsonValue; error?: string },
    ) =>
      (
        await db.jobRecord.updateMany({
          where: { id, status: { in: OPEN } },
          data: {
            status,
            progress: status === 'SUCCEEDED' ? 100 : undefined,
            result: data.result,
            error: data.error?.slice(0, 2000),
          },
        })
      ).count === 1,
  };
}
export type JobRecordRepository = ReturnType<typeof createJobRecordRepository>;
