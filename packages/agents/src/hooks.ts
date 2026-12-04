import { AsyncLocalStorage } from 'node:async_hooks';
import type { AgentCall, AgentHooks } from '@pipeline/domain';

/** Carries the caller's hooks into workflow steps without threading them through step schemas. */
export const hooksStorage = new AsyncLocalStorage<AgentHooks>();

/** Times one agent call and reports it, success or failure. */
export async function recordAgentCall<T extends { usage?: { inputTokens?: number; outputTokens?: number } }>(
  meta: Pick<AgentCall, 'agentName' | 'provider' | 'model'>,
  call: () => Promise<T>,
): Promise<T> {
  const hooks = hooksStorage.getStore();
  const started = performance.now();
  try {
    const res = await call();
    await hooks?.onAgentCall({
      ...meta,
      inputTokens: res.usage?.inputTokens,
      outputTokens: res.usage?.outputTokens,
      latencyMs: Math.round(performance.now() - started),
      status: 'succeeded',
    });
    return res;
  } catch (e) {
    await hooks?.onAgentCall({
      ...meta,
      latencyMs: Math.round(performance.now() - started),
      status: 'failed',
      error: String(e),
    });
    throw e;
  }
}
