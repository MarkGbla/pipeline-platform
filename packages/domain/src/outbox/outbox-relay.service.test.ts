import { expect, it, vi } from 'vitest';
import { createOutboxRelayService } from './outbox-relay.service';

const event = (id: string) => ({
  id,
  type: 't',
  aggregateId: 'a',
  dedupeKey: `t:${id}`,
  payload: {},
  correlationId: null,
});

it('publishes claimed events with jobId = dedupeKey and marks only successes as published', async () => {
  const outbox = {
    claimUnpublished: vi.fn(async () => [event('1'), event('2')]),
    markPublished: vi.fn(async () => ({ count: 1 })),
    recordFailure: vi.fn(async () => ({})),
  };
  const uow = { run: (fn: (r: unknown) => unknown) => fn({ outbox }) } as never;
  const queue = {
    publish: vi.fn(async ({ jobId }: { jobId: string }) => {
      if (jobId === 't:2') throw new Error('redis down');
    }),
  };
  const now = new Date('2026-12-04T00:00:00Z');
  const res = await createOutboxRelayService({ uow, queue, clock: { now: () => now } }).relayBatch(10);
  expect(res).toEqual({ published: 1, failed: 1 });
  expect(queue.publish).toHaveBeenCalledWith(expect.objectContaining({ name: 't', jobId: 't:1' }));
  expect(outbox.markPublished).toHaveBeenCalledWith(['1'], now);
  expect(outbox.recordFailure).toHaveBeenCalledWith('2', expect.stringContaining('redis down'));
});
