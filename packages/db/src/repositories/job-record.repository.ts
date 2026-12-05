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

const DEAD_LETTER = 'dead-letter';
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

    // ── job monitor (P2.10)
    /** A job's last attempt failed: keep it for the admin monitor (one row per queue job id). */
    recordFailure: (f: {
      name: string;
      jobId: string;
      input: Prisma.InputJsonValue;
      error: string;
      correlationId?: string;
    }) =>
      db.jobRecord.upsert({
        where: { dedupeKey: `failed:${f.jobId}` },
        create: {
          queue: DEAD_LETTER,
          name: f.name,
          dedupeKey: `failed:${f.jobId}`,
          input: f.input,
          status: 'FAILED',
          error: f.error.slice(0, 2000),
          correlationId: f.correlationId,
        },
        update: { status: 'FAILED', error: f.error.slice(0, 2000), attempts: { increment: 1 } },
      }),
    failedJobs: () =>
      db.jobRecord.findMany({
        where: { queue: DEAD_LETTER, status: 'FAILED' },
        orderBy: { updatedAt: 'desc' },
        take: 100,
        select: jobSelect,
      }),
    findFailed: (id: string) =>
      db.jobRecord.findFirst({ where: { id, queue: DEAD_LETTER }, select: jobSelect }),
    /** Retried or discarded: closes the failure once. */
    closeFailure: async (id: string, result: Prisma.InputJsonValue) =>
      (
        await db.jobRecord.updateMany({
          where: { id, queue: DEAD_LETTER, status: 'FAILED' },
          data: { status: 'CANCELLED', result },
        })
      ).count === 1,
    outboxBacklog: async () =>
      (
        await db.outboxEvent.groupBy({
          by: ['type'],
          where: { publishedAt: null },
          _count: { _all: true },
          _min: { createdAt: true },
        })
      ).map((g) => ({ type: g.type, count: g._count._all, oldest: g._min.createdAt })),
    aiUsage: async (since: Date) =>
      (
        await db.agentRun.groupBy({
          by: ['projectId'],
          where: { createdAt: { gte: since } },
          _count: { _all: true },
          _sum: { inputTokens: true, outputTokens: true },
          orderBy: { _count: { projectId: 'desc' } },
          take: 50,
        })
      ).map((g) => ({
        projectId: g.projectId,
        runs: g._count._all,
        inputTokens: g._sum.inputTokens ?? 0,
        outputTokens: g._sum.outputTokens ?? 0,
      })),
  };
}
export type JobRecordRepository = ReturnType<typeof createJobRecordRepository>;
