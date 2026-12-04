import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import type { AgentCall } from '@pipeline/domain';
import { createModels } from '@pipeline/integrations';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createAgentRuntime } from '../src/runtime';

let pg: StartedPostgreSqlContainer;
const DRAFT = {
  summary: 'Pipeline helps projects become digital public goods.',
  keywords: ['dpg', 'open source'],
};

beforeAll(async () => {
  pg = await new PostgreSqlContainer('postgres:18-alpine').start();
}, 120_000);
afterAll(() => pg?.stop());

const runtime = (response: string) =>
  createAgentRuntime({
    models: createModels({ provider: 'mock', response }),
    // Tests let Mastra create its tables; production runs `mastra:migrate` instead.
    storage: { connectionString: pg.getConnectionUri(), disableInit: false },
  });

describe('demo summary workflow', () => {
  it('drafts with structured output, suspends for review, and resumes from persisted state', async () => {
    const calls: AgentCall[] = [];
    const hooks = { onAgentCall: async (c: AgentCall) => void calls.push(c) };

    const first = runtime(JSON.stringify(DRAFT));
    const started = await first.summaryWorkflow.start(
      { jobId: 'j1', text: 'Some long text about Pipeline.' },
      hooks,
    );
    expect(started).toMatchObject({ status: 'suspended', draft: DRAFT });
    expect(calls).toEqual([
      expect.objectContaining({
        agentName: 'summarizer',
        provider: 'mock',
        status: 'succeeded',
        inputTokens: 10,
      }),
    ]);
    await first.close();

    // A brand-new runtime (as after a worker restart) resumes the run from Postgres.
    const second = runtime(JSON.stringify(DRAFT));
    const resumed = await second.summaryWorkflow.resume({ runId: started.runId, approved: true }, hooks);
    expect(resumed).toEqual({
      status: 'completed',
      runId: started.runId,
      result: { ...DRAFT, approved: true },
    });
    expect(calls).toHaveLength(1); // resume does not call the model again
    await second.close();
  });

  it('rejects malformed model output and records the failed call', async () => {
    const calls: AgentCall[] = [];
    const rt = runtime('{"summary": 42}');
    await expect(
      rt.summaryWorkflow.start({ jobId: 'j2', text: 'x' }, { onAgentCall: async (c) => void calls.push(c) }),
    ).rejects.toThrow();
    expect(calls.at(-1)?.status).toBe('failed');
    await rt.close();
  });
});
