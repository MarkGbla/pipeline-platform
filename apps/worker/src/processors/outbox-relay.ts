import type { Logger } from 'pino';
import type { Container } from '../container';

/** Polls the outbox and publishes committed events to BullMQ. Returns a stopper. */
export function startOutboxRelay(c: Container, opts: { pollMs: number; log: Logger }) {
  let stopped = false;
  let running: Promise<void> = Promise.resolve();
  const tick = async () => {
    try {
      // Drain in batches while there is backlog, then wait for the next poll.
      for (let n = 100; n === 100 && !stopped; ) {
        const r = await c.services.outboxRelay.relayBatch(100);
        n = r.published + r.failed;
        if (r.published || r.failed) opts.log.info(r, 'outbox relayed');
      }
    } catch (err) {
      opts.log.error({ err }, 'outbox relay failed');
    }
  };
  const timer = setInterval(() => {
    running = running.then(tick);
  }, opts.pollMs);
  return async () => {
    stopped = true;
    clearInterval(timer);
    await running;
  };
}
