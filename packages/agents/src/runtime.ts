import { Mastra } from '@mastra/core';
import { PostgresStore } from '@mastra/pg';
import type { SummaryDraft, SummaryResult, SummaryWorkflow, WorkflowOutcome } from '@pipeline/domain';
import type { LanguageModelV4 } from '@ai-sdk/provider';

type ModelInstance = LanguageModelV4;
import { hooksStorage } from './hooks';
import { createSummarizerAgent, createSummaryWorkflow } from './workflows/summary.workflow';

export type AgentRuntimeConfig = {
  models: { provider: string; reasoning: ModelInstance; fast: ModelInstance };
  /** Mastra keeps workflow snapshots (for suspend/resume) in its own Postgres schema. */
  storage: { connectionString: string; schemaName?: string; disableInit?: boolean };
};

const modelId = (m: ModelInstance) => m.modelId;

export function createAgentRuntime(cfg: AgentRuntimeConfig) {
  const storage = new PostgresStore({
    id: 'pipeline-mastra',
    connectionString: cfg.storage.connectionString,
    schemaName: cfg.storage.schemaName ?? 'mastra',
    // Runtime uses the DML-only role; tables are created at deploy time by `pnpm mastra:migrate`.
    disableInit: cfg.storage.disableInit ?? true,
  });
  const summaryWorkflowDef = createSummaryWorkflow({
    provider: cfg.models.provider,
    model: modelId(cfg.models.fast),
  });
  const mastra = new Mastra({
    agents: { summarizer: createSummarizerAgent(cfg.models.fast) },
    workflows: { summaryWorkflow: summaryWorkflowDef },
    storage,
    logger: false,
  });

  type Result = Awaited<ReturnType<Awaited<ReturnType<typeof summaryWorkflowDef.createRun>>['start']>>;
  const toOutcome = (runId: string, r: Result): WorkflowOutcome<SummaryDraft, SummaryResult> => {
    if (r.status === 'suspended') {
      const step = r.steps['draft'];
      if (step?.status !== 'success') throw new Error('summary workflow suspended without a draft');
      return { status: 'suspended', runId, draft: step.output as SummaryDraft };
    }
    if (r.status === 'success') return { status: 'completed', runId, result: r.result as SummaryResult };
    throw new Error(`summary workflow ${r.status}: ${'error' in r ? String(r.error) : 'unknown error'}`);
  };

  const summaryWorkflow: SummaryWorkflow = {
    id: 'demo-summary',
    start: (input, hooks) =>
      hooksStorage.run(hooks, async () => {
        const run = await mastra.getWorkflow('summaryWorkflow').createRun();
        return toOutcome(run.runId, await run.start({ inputData: input }));
      }),
    resume: ({ runId, approved }, hooks) =>
      hooksStorage.run(hooks, async () => {
        const run = await mastra.getWorkflow('summaryWorkflow').createRun({ runId });
        return toOutcome(runId, await run.resume({ step: 'review', resumeData: { approved } }));
      }),
  };

  return { mastra, storage, summaryWorkflow, close: () => storage.close() };
}
export type AgentRuntime = ReturnType<typeof createAgentRuntime>;
