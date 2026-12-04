import type { UnitOfWork } from '@pipeline/db';
import type { AgentHooks, SummaryWorkflow, WorkflowOutcome } from '../ports/agent-workflows';
import type { Actor } from '../shared/actor';
import { ConflictError, NotFoundError, UnauthenticatedError, ValidationError } from '../shared/errors';
import { canViewJob } from '../jobs/job.policy';

export const SUMMARY_JOB = 'demo.summary';
export const SUMMARY_REQUESTED = 'demo.summary.requested';
export const SUMMARY_RESUME = 'demo.summary.resume';
const MAX_TEXT = 20_000;

/**
 * Phase 0 reference flow (exit gate): request → outbox → worker → Mastra structured workflow → persisted result
 * → UI polls the job. Also exercises the suspend/resume human checkpoint.
 */
/** `workflow` is only needed by the worker (process/processResume); the web app only requests. */
export function createSummaryService({
  uow,
  workflow: maybeWorkflow,
}: {
  uow: UnitOfWork;
  workflow?: SummaryWorkflow;
}) {
  const wf = (): SummaryWorkflow => {
    if (!maybeWorkflow) throw new Error('summary workflow is not configured in this process');
    return maybeWorkflow;
  };
  const hooksFor = (jobId: string, correlationId: string | null): AgentHooks => ({
    onAgentCall: async (call) => {
      await uow.read.agentRuns.record({
        ...call,
        jobId,
        workflowId: 'demo-summary',
        trigger: SUMMARY_JOB,
        correlationId: correlationId ?? undefined,
      });
    },
  });

  async function settle(jobId: string, outcome: WorkflowOutcome<unknown, unknown>) {
    if (outcome.status === 'suspended')
      await uow.read.jobs.finish(jobId, 'WAITING_FOR_INPUT', {
        result: { runId: outcome.runId, draft: outcome.draft } as never,
      });
    else
      await uow.read.jobs.finish(jobId, 'SUCCEEDED', {
        result: { runId: outcome.runId, ...(outcome.result as object) } as never,
      });
  }

  return {
    async request(actor: Actor, text: string, correlationId?: string): Promise<{ jobId: string }> {
      if (actor.kind !== 'user') throw new UnauthenticatedError();
      const trimmed = text.trim();
      if (!trimmed || trimmed.length > MAX_TEXT)
        throw new ValidationError('summary.text_invalid', { max: MAX_TEXT });
      return uow.run(async (r) => {
        const job = await r.jobs.create({
          queue: 'pipeline',
          name: SUMMARY_JOB,
          input: { text: trimmed },
          requestedById: actor.userId,
          correlationId,
        });
        await r.outbox.add({
          type: SUMMARY_REQUESTED,
          aggregateId: job.id,
          dedupeKey: `${SUMMARY_REQUESTED}:${job.id}`,
          correlationId,
        });
        return { jobId: job.id };
      });
    },

    /** Human checkpoint: the requester approves or rejects the AI draft. */
    async requestResume(
      actor: Actor,
      jobId: string,
      approved: boolean,
      correlationId?: string,
    ): Promise<void> {
      const job = await uow.read.jobs.findById(jobId);
      if (!job || job.name !== SUMMARY_JOB || !canViewJob(actor, job) || actor.kind !== 'user')
        throw new NotFoundError('job.not_found');
      if (job.status !== 'WAITING_FOR_INPUT') throw new ConflictError('job.not_waiting');
      await uow.run(async (r) => {
        await r.outbox.add({
          type: SUMMARY_RESUME,
          aggregateId: jobId,
          payload: { approved },
          dedupeKey: `${SUMMARY_RESUME}:${jobId}`,
          correlationId,
        });
        await r.audit.record({
          actorKind: 'USER',
          actorUserId: actor.userId,
          action: 'demo.summary.review',
          targetType: 'job',
          targetId: jobId,
          summary: { approved },
        });
      });
    },

    /** Called by the worker when the last attempt failed, including timeouts. */
    async fail(jobId: string, error: string): Promise<void> {
      await uow.read.jobs.finish(jobId, 'FAILED', { error });
    },

    /** Worker entry. Safe to call again for the same job: a finished job is skipped. Throws to trigger a retry. */
    async process(jobId: string, opts: { finalAttempt: boolean }): Promise<'done' | 'skipped'> {
      const job = await uow.read.jobs.findById(jobId);
      if (!job) return 'skipped';
      if (!(await uow.read.jobs.markRunning(jobId))) return 'skipped';
      try {
        const text = (job.input as { text: string }).text;
        await settle(jobId, await wf().start({ jobId, text }, hooksFor(jobId, job.correlationId)));
        return 'done';
      } catch (e) {
        if (opts.finalAttempt) await uow.read.jobs.finish(jobId, 'FAILED', { error: String(e) });
        throw e;
      }
    },

    async processResume(
      jobId: string,
      approved: boolean,
      opts: { finalAttempt: boolean },
    ): Promise<'done' | 'skipped'> {
      const job = await uow.read.jobs.findById(jobId);
      const runId = (job?.result as { runId?: string } | null)?.runId;
      // RUNNING with a runId means a previous resume attempt crashed mid-way; retry it.
      if (!job || !runId || (job.status !== 'WAITING_FOR_INPUT' && job.status !== 'RUNNING'))
        return 'skipped';
      if (!(await uow.read.jobs.markRunning(jobId))) return 'skipped';
      try {
        await settle(jobId, await wf().resume({ runId, approved }, hooksFor(jobId, job.correlationId)));
        return 'done';
      } catch (e) {
        if (opts.finalAttempt) await uow.read.jobs.finish(jobId, 'FAILED', { error: String(e) });
        throw e;
      }
    },
  };
}
export type SummaryService = ReturnType<typeof createSummaryService>;
