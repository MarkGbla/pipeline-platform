import { Worker, type Job } from 'bullmq';
import { GenericContainer, Wait, type StartedTestContainer } from 'testcontainers';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createBullJobQueue, DEFAULT_JOB_OPTIONS, QUEUE_NAME, toJobId } from '../src/queue/bullmq';
import { assertNoEviction, createRedisConnection } from '../src/queue/redis';

let redisC: StartedTestContainer;
let url: string;
beforeAll(async () => {
  redisC = await new GenericContainer('redis:8-alpine')
    .withCommand(['redis-server', '--maxmemory-policy', 'noeviction'])
    .withExposedPorts(6379)
    .withWaitStrategy(Wait.forLogMessage('Ready to accept connections'))
    .withStartupTimeout(120_000)
    .start();
  url = `redis://${redisC.getHost()}:${redisC.getMappedPort(6379)}`;
}, 120_000);
afterAll(() => redisC?.stop());

describe('BullMQ job queue (contract)', () => {
  it('publishing the same dedupe key twice enqueues one job; data and ids survive the round trip', async () => {
    const conn = createRedisConnection(url, 'test-pub');
    const q = createBullJobQueue(conn);
    const data = { aggregateId: 'a1', payload: { n: 1 }, correlationId: 'c1' };
    await q.publish({ name: 'demo.event', jobId: 'demo.event:a1:2026-12-06', data });
    await q.publish({ name: 'demo.event', jobId: 'demo.event:a1:2026-12-06', data });
    expect(await q.queue.getJobCountByTypes('waiting')).toBe(1);
    const job = (await q.queue.getJob(toJobId('demo.event:a1:2026-12-06')))!;
    expect(job.name).toBe('demo.event');
    expect(job.data).toEqual(data);
    expect(job.opts.attempts).toBe(DEFAULT_JOB_OPTIONS.attempts);
    await q.queue.obliterate({ force: true });
    await q.close();
    conn.disconnect();
  });

  it('a job that fails is retried with backoff and then completes', async () => {
    const conn = createRedisConnection(url, 'test-retry');
    const q = createBullJobQueue(conn);
    await q.publish({ name: 'flaky', jobId: 'flaky:1', data: { aggregateId: 'x', payload: null } });
    const attempts: number[] = [];
    const done = new Promise<Job>((resolve, reject) => {
      const w = new Worker(
        QUEUE_NAME,
        async (job) => {
          attempts.push(job.attemptsMade);
          if (job.attemptsMade === 0) throw new Error('transient');
          return 'ok';
        },
        { connection: createRedisConnection(url, 'test-worker') },
      );
      w.on('completed', (job) => void w.close().then(() => resolve(job)));
      w.on('error', reject);
    });
    const job = await done;
    expect(attempts).toEqual([0, 1]);
    expect(job.returnvalue).toBe('ok');
    await q.close();
    conn.disconnect();
  }, 30_000);

  it('refuses a Redis that may evict jobs', async () => {
    const conn = createRedisConnection(url, 'test-evict');
    await assertNoEviction(conn);
    await conn.config('SET', 'maxmemory-policy', 'allkeys-lru');
    await expect(assertNoEviction(conn)).rejects.toThrow(/noeviction/);
    await conn.config('SET', 'maxmemory-policy', 'noeviction');
    conn.disconnect();
  });
});
