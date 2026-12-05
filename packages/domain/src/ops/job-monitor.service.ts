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

    /**
     * Agent activity: per-agent totals over the window and the newest runs, filterable. Names only for projects;
     * errors are the recorded (truncated) failure text, which never holds secrets (redacted before the model call).
     */
    async agents(
      actor: Actor,
      f: { agentName?: string; status?: string; projectId?: string; before?: Date } = {},
    ) {
      can(actor);
      const windowDays = 30;
      const since = new Date(clock.now().getTime() - windowDays * 86400_000);
      const [groups, runs] = await Promise.all([
        uow.read.agentRuns.summary(since),
        uow.read.agentRuns.list({ ...f, limit: 50 }),
      ]);
      const byAgent = new Map<
        string,
        { runs: number; failed: number; tokens: number; latencyTotal: number; lastRunAt: Date | null }
      >();
      for (const g of groups) {
        const a = byAgent.get(g.agentName) ?? {
          runs: 0,
          failed: 0,
          tokens: 0,
          latencyTotal: 0,
          lastRunAt: null,
        };
        const n = g._count._all;
        a.runs += n;
        if (g.status === 'failed') a.failed += n;
        a.tokens += (g._sum.inputTokens ?? 0) + (g._sum.outputTokens ?? 0);
        a.latencyTotal += (g._avg.latencyMs ?? 0) * n;
        if (g._max.createdAt && (!a.lastRunAt || g._max.createdAt > a.lastRunAt))
          a.lastRunAt = g._max.createdAt;
        byAgent.set(g.agentName, a);
      }
      const names = await uow.read.adminOverview.names(
        [],
        [...new Set(runs.flatMap((r) => (r.projectId ? [r.projectId] : [])))],
      );
      return {
        windowDays,
        agents: [...byAgent].map(([name, a]) => ({
          name,
          runs: a.runs,
          failed: a.failed,
          tokens: a.tokens,
          avgLatencyMs: a.runs ? Math.round(a.latencyTotal / a.runs) : 0,
          lastRunAt: a.lastRunAt,
        })),
        runs: runs.map((r) => ({
          id: r.id,
          agentName: r.agentName,
          status: r.status,
          trigger: r.trigger,
          provider: r.provider,
          model: r.model,
          tokens: (r.inputTokens ?? 0) + (r.outputTokens ?? 0),
          latencyMs: r.latencyMs,
          error: r.error,
          projectId: r.projectId,
          project: r.projectId ? (names.projects.get(r.projectId) ?? null) : null,
          createdAt: r.createdAt,
        })),
        nextBefore: runs.length === 50 ? runs.at(-1)!.createdAt : null,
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
