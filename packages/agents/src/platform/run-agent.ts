import type { Agent } from '@mastra/core/agent';
import type { AgentCall } from '@pipeline/domain';
import type { z } from 'zod';
import { AGENT_REGISTRY, AgentDisabledError, agentEnabled, type AgentName, type AiSwitch } from './registry';

/**
 * Runs one registered agent for structured output under its budget (output tokens, wall-clock timeout) and the
 * kill switch. Output is schema-checked before anyone sees it. Every call, success or failure, is reported.
 */
export async function runStructured<S extends z.ZodType>(opts: {
  name: AgentName;
  agent: Agent;
  prompt: string;
  schema: S;
  aiSwitch: AiSwitch;
  meta: { provider: string; model: string };
  onCall: (call: AgentCall) => Promise<void>;
}): Promise<z.infer<S>> {
  if (!agentEnabled(opts.aiSwitch, opts.name)) throw new AgentDisabledError(opts.name);
  const spec = AGENT_REGISTRY[opts.name];
  const started = performance.now();
  const report = (c: Partial<AgentCall> & Pick<AgentCall, 'status'>) =>
    opts.onCall({
      agentName: opts.name,
      ...opts.meta,
      latencyMs: Math.round(performance.now() - started),
      ...c,
    });
  try {
    const res = await opts.agent.generate(opts.prompt, {
      structuredOutput: { schema: opts.schema },
      modelSettings: { maxOutputTokens: spec.maxOutputTokens },
      abortSignal: AbortSignal.timeout(spec.timeoutMs),
    });
    const parsed = opts.schema.safeParse(res.object);
    if (!parsed.success)
      throw new Error(`${opts.name} returned invalid output: ${parsed.error.message.slice(0, 500)}`);
    await report({
      status: 'succeeded',
      inputTokens: res.usage?.inputTokens,
      outputTokens: res.usage?.outputTokens,
    });
    return parsed.data;
  } catch (e) {
    await report({ status: 'failed', error: String(e) });
    throw e;
  }
}
