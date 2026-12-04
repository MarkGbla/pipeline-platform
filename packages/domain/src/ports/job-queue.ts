/** Publishes outbox events as jobs. `jobId` is the outbox dedupe key, so a re-publish is a no-op. */
export interface JobQueue {
  publish(job: {
    name: string;
    jobId: string;
    data: { aggregateId: string; payload: unknown; correlationId?: string };
  }): Promise<void>;
}
