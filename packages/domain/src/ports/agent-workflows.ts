/** Metadata for one model call, recorded as an AgentRun. Implemented by packages/agents. */
export type AgentCall = {
  agentName: string;
  provider: string;
  model: string;
  inputTokens?: number;
  outputTokens?: number;
  latencyMs: number;
  status: 'succeeded' | 'failed';
  error?: string;
};
export type AgentHooks = { onAgentCall: (call: AgentCall) => Promise<void> };

export type SummaryDraft = { summary: string; keywords: string[] };
export type SummaryResult = SummaryDraft & { approved: boolean };
export type WorkflowOutcome<D, R> =
  { status: 'suspended'; runId: string; draft: D } | { status: 'completed'; runId: string; result: R };

/** Demo workflow: structured-output draft, then a human approval checkpoint (suspend/resume). */
export interface SummaryWorkflow {
  readonly id: string;
  start(
    input: { jobId: string; text: string },
    hooks: AgentHooks,
  ): Promise<WorkflowOutcome<SummaryDraft, SummaryResult>>;
  resume(
    input: { runId: string; approved: boolean },
    hooks: AgentHooks,
  ): Promise<WorkflowOutcome<SummaryDraft, SummaryResult>>;
}
