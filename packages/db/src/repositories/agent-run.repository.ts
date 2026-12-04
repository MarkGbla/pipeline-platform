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
  };
}
export type AgentRunRepository = ReturnType<typeof createAgentRunRepository>;
