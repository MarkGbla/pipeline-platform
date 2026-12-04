import { SUMMARY_REQUESTED, SUMMARY_RESUME } from '@pipeline/domain';
import type { Container } from '../container';
import type { ProcessorSpec } from '../jobs/run-job';

/** Job name (= outbox event type) → processor. Processors only parse and call one service method. */
export function createProcessors(c: Container): Record<string, ProcessorSpec> {
  const failSummary: ProcessorSpec['onFinalFailure'] = (job, err) =>
    c.services.summaries.fail(job.data.aggregateId, String(err));
  return {
    [SUMMARY_REQUESTED]: {
      timeoutMs: 120_000,
      run: (job, ctx) =>
        c.services.summaries.process(job.data.aggregateId, { finalAttempt: ctx.finalAttempt }),
      onFinalFailure: failSummary,
    },
    [SUMMARY_RESUME]: {
      timeoutMs: 120_000,
      run: (job, ctx) => {
        const { approved } = job.data.payload as { approved: boolean };
        return c.services.summaries.processResume(job.data.aggregateId, approved, {
          finalAttempt: ctx.finalAttempt,
        });
      },
      onFinalFailure: failSummary,
    },
  };
}
