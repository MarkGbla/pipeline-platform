import { DelayedError, type Job } from 'bullmq';
import type { Redis } from 'ioredis';
import type { Logger } from 'pino';

export type JobData = { aggregateId: string; payload: unknown; correlationId?: string };
export type JobContext = { correlationId: string; finalAttempt: boolean; log: Logger; signal: AbortSignal };
export type Processor = (job: Job<JobData>, ctx: JobContext) => Promise<unknown>;
export type ProcessorSpec = {
  run: Processor;
  timeoutMs?: number;
  /** Jobs sharing a key never run at the same time (e.g. one assessment per project). */
  concurrencyKey?: (job: Job<JobData>) => string | undefined;
  /** Runs once when the last attempt fails (including timeouts), e.g. to mark the JobRecord FAILED. */
  onFinalFailure?: (job: Job<JobData>, error: unknown) => Promise<void>;
};

export class JobTimeoutError extends Error {}

const LOCK_RELEASE = `if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) else return 0 end`;

/**
 * Wraps every processor: correlation id, structured logs, timeout, a per-key Redis lock and the
 * final-attempt flag. Retries and backoff come from the queue's default job options.
 */
export function wrapProcessor(
  spec: ProcessorSpec,
  deps: {
    redis: Redis;
    log: Logger;
    /** Every job's final failure, for the admin job monitor. */
    onFailed?: (job: Job<JobData>, error: unknown) => Promise<unknown>;
  },
) {
  const timeoutMs = spec.timeoutMs ?? 5 * 60_000;
  return async (job: Job<JobData>, token?: string) => {
    const correlationId = job.data.correlationId ?? job.id ?? 'unknown';
    const log = deps.log.child({
      job: job.name,
      jobId: job.id,
      correlationId,
      attempt: job.attemptsMade + 1,
    });
    const finalAttempt = job.attemptsMade + 1 >= (job.opts.attempts ?? 1);

    const key = spec.concurrencyKey?.(job);
    const lockKey = key ? `lock:${key}` : null;
    const lockValue = `${job.id}:${job.attemptsMade}`;
    if (lockKey && (await deps.redis.set(lockKey, lockValue, 'PX', timeoutMs + 30_000, 'NX')) !== 'OK') {
      log.info({ lockKey }, 'concurrency key busy; delaying');
      await job.moveToDelayed(Date.now() + 5_000, token);
      throw new DelayedError();
    }

    const controller = new AbortController();
    let timer: NodeJS.Timeout | undefined;
    const started = Date.now();
    try {
      log.info('job started');
      const result = await Promise.race([
        spec.run(job, { correlationId, finalAttempt, log, signal: controller.signal }),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => {
            controller.abort();
            reject(new JobTimeoutError(`timed out after ${timeoutMs}ms`));
          }, timeoutMs);
        }),
      ]);
      log.info({ ms: Date.now() - started }, 'job finished');
      return result;
    } catch (e) {
      log.error({ err: e, ms: Date.now() - started, finalAttempt }, 'job failed');
      if (finalAttempt) {
        await spec.onFinalFailure?.(job, e).catch((err) => log.error({ err }, 'onFinalFailure failed'));
        await deps.onFailed?.(job, e).catch((err) => log.error({ err }, 'recording the failure failed'));
      }
      throw e;
    } finally {
      clearTimeout(timer);
      if (lockKey) await deps.redis.eval(LOCK_RELEASE, 1, lockKey, lockValue);
    }
  };
}
