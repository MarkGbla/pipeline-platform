import type { NewOutboxEvent, UnitOfWork } from '@pipeline/db';
import { authorize } from '../authz/guard';
import type { Clock } from '../ports/clock';
import type { Actor } from '../shared/actor';
import { ConflictError, NotFoundError } from '../shared/errors';
import { auditActor, auditMeta, type RequestMeta } from '../shared/request-meta';

type FailedInput = {
  aggregateId: string;
  payload?: NewOutboxEvent['payload'];
  correlationId?: string;
  jobId?: string;
};

/**
 * Admin job monitor (P2.10): outbox backlog, jobs whose last attempt failed (retry or discard, audited),
 * and AI usage per project.
 * shortcut: counts come from the database (outbox backlog + recorded failures), not live BullMQ queue
 * state; add a worker-side stats endpoint if waiting/active counts are needed.
 */
export function createJobMonitorService({ uow, clock }: { uow: UnitOfWork; clock: Clock }) {
  const can = (actor: Actor) => authorize(actor, 'admin.jobs.manage', { now: clock.now() });
  return {
    /**
     * P4.5 alerting snapshot (no actor: the route checks the ops token). `aiBudgetTokens24h` comes from the deployment;
     * thresholds live in docs/operations/observability.md.
     */
    async metrics(aiBudgetTokens24h?: number) {
      const m = await uow.read.jobs.opsSnapshot(clock.now());
      return {
        ...m,
        aiBudgetTokens24h: aiBudgetTokens24h ?? null,
        aiBudgetUsed: aiBudgetTokens24h ? m.aiTokens24h / aiBudgetTokens24h : null,
        dbConnectionSaturation: m.dbConnectionsMax ? m.dbConnectionsUsed / m.dbConnectionsMax : null,
        webhookRejectionRate: m.webhooksLastHour ? m.webhooksRejectedLastHour / m.webhooksLastHour : 0,
      };
    },

    async overview(actor: Actor) {
      can(actor);
      const since = new Date(clock.now().getTime() - 30 * 86400_000);
      const [backlog, failed, usage] = await Promise.all([
        uow.read.jobs.outboxBacklog(),
        uow.read.jobs.failedJobs(),
        uow.read.jobs.aiUsage(since),
      ]);
      const names = new Map(
        await Promise.all(
          usage
            .filter((u) => u.projectId)
            .map(
              async (u) =>
                [
                  u.projectId!,
                  (await uow.read.projects.findById(u.projectId!))?.name ?? '(deleted)',
                ] as const,
            ),
        ),
      );
      return {
        backlog,
        failed,
        aiUsage: usage.map((u) => ({ ...u, project: u.projectId ? names.get(u.projectId)! : '(platform)' })),
        aiWindowDays: 30,
      };
    },

    /** Re-run a failed job through the outbox with a fresh dedupe key (processors are idempotent). */
    async retry(actor: Actor, id: string, meta?: RequestMeta) {
      can(actor);
      return uow.run(async (r) => {
        const job = await r.jobs.findFailed(id);
        if (!job) throw new NotFoundError('job.not_found');
        const input = (job.input ?? {}) as FailedInput;
        const dedupeKey = `${input.jobId ?? job.id}:retry:${clock.now().getTime()}`;
        if (!(await r.jobs.closeFailure(id, { retriedAs: dedupeKey })))
          throw new ConflictError('job.already_closed');
        await r.outbox.add({
          type: job.name,
          aggregateId: input.aggregateId,
          dedupeKey,
          payload: input.payload ?? {},
          correlationId: input.correlationId,
        });
        await r.audit.record({
          ...auditActor(actor),
          ...auditMeta(meta),
          action: 'job.retry',
          targetType: 'job',
          targetId: id,
          summary: { name: job.name },
        });
        return { retriedAs: dedupeKey };
      });
    },

    async discard(actor: Actor, id: string, meta?: RequestMeta) {
      can(actor);
      return uow.run(async (r) => {
        const job = await r.jobs.findFailed(id);
        if (!job) throw new NotFoundError('job.not_found');
        if (!(await r.jobs.closeFailure(id, { discarded: true })))
          throw new ConflictError('job.already_closed');
        await r.audit.record({
          ...auditActor(actor),
          ...auditMeta(meta),
          action: 'job.discard',
          targetType: 'job',
          targetId: id,
          summary: { name: job.name },
        });
        return { discarded: true };
      });
    },
  };
}
export type JobMonitorService = ReturnType<typeof createJobMonitorService>;
