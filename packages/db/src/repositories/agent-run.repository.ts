import type { DbClient } from '../client';

export type NewAgentRun = {
  agentName: string;
  workflowId?: string;
  workflowRunId?: string;
  jobId?: string;
  projectId?: string;
  trigger: string;
  provider: string;
  model: string;
  inputTokens?: number;
  outputTokens?: number;
  latencyMs: number;
  status: 'succeeded' | 'failed';
  error?: string;
  correlationId?: string;
};

export function createAgentRunRepository(db: DbClient) {
  return {
    record: (r: NewAgentRun) =>
      db.agentRun.create({ data: { ...r, error: r.error?.slice(0, 2000) }, select: { id: true } }),
    listByJob: (jobId: string) => db.agentRun.findMany({ where: { jobId }, orderBy: { createdAt: 'asc' } }),
    /** Runs, failures, tokens and mean latency per agent since a date. */
    summary: (since: Date) =>
      db.agentRun.groupBy({
        by: ['agentName', 'status'],
        where: { createdAt: { gte: since } },
        _count: { _all: true },
        _sum: { inputTokens: true, outputTokens: true },
        _avg: { latencyMs: true },
        _max: { createdAt: true },
      }),
    /** Newest runs first, keyset-paged on createdAt. */
    list: (f: { agentName?: string; status?: string; projectId?: string; before?: Date; limit: number }) =>
      db.agentRun.findMany({
        where: {
          agentName: f.agentName,
          status: f.status,
          projectId: f.projectId,
          createdAt: f.before ? { lt: f.before } : undefined,
        },
        orderBy: { createdAt: 'desc' },
        take: f.limit,
      }),
  };
}
export type AgentRunRepository = ReturnType<typeof createAgentRunRepository>;
