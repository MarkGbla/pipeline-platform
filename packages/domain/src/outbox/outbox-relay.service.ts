import type { UnitOfWork } from '@pipeline/db';
import type { Clock } from '../ports/clock';
import type { JobQueue } from '../ports/job-queue';

/**
 * Moves committed outbox events onto the job queue (at-least-once). Rows stay locked for the duration of the
 * batch, so concurrent relays never publish the same row at once; a crash after publish but before commit
 * re-publishes, which the queue drops because `jobId = dedupeKey`.
 */
export function createOutboxRelayService({
  uow,
  queue,
  clock,
}: {
  uow: UnitOfWork;
  queue: JobQueue;
  clock: Clock;
}) {
  return {
    async relayBatch(limit = 100): Promise<{ published: number; failed: number }> {
      return uow.run(async (r) => {
        const events = await r.outbox.claimUnpublished(limit, clock.now());
        const published: string[] = [];
        let failed = 0;
        for (const e of events) {
          try {
            await queue.publish({
              name: e.type,
              jobId: e.dedupeKey,
              data: {
                aggregateId: e.aggregateId,
                payload: e.payload,
                correlationId: e.correlationId ?? undefined,
              },
            });
            published.push(e.id);
          } catch (err) {
            failed++;
            await r.outbox.recordFailure(e.id, String(err));
          }
        }
        if (published.length) await r.outbox.markPublished(published, clock.now());
        return { published: published.length, failed };
      });
    },
  };
}
export type OutboxRelayService = ReturnType<typeof createOutboxRelayService>;
