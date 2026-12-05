import { createAnthropic } from '@ai-sdk/anthropic';
import { createOpenAICompatible } from '@ai-sdk/openai-compatible';
import type { LanguageModelV4 } from '@ai-sdk/provider';
import { MockLanguageModelV4 } from 'ai/test';
import { mockAnswer } from './mock-object';

export type AiConfig =
  /** `baseUrl` only for a gateway or proxy in front of the API (and the contract test). */
  | { provider: 'anthropic'; apiKey: string; reasoningModel: string; fastModel: string; baseUrl?: string }
  /** Ollama, vLLM, LiteLLM… — lets self-hosters run with no commercial model dependency. */
  | {
      provider: 'openai-compatible';
      baseUrl: string;
      apiKey?: string;
      reasoningModel: string;
      fastModel: string;
    }
  /** Deterministic offline model for tests and credential-free Compose runs. */
  | { provider: 'mock'; response: string; delayMs?: number };

/** `reasoning` for assessment and drafting, `fast` for classification and routing (plan §1.2). */
/** Model objects (never bare id strings), so callers do not depend on a global provider registry. */
export type ModelInstance = LanguageModelV4;
export type Models = { provider: string; reasoning: ModelInstance; fast: ModelInstance };

export function createModels(cfg: AiConfig): Models {
  switch (cfg.provider) {
    case 'anthropic': {
      const anthropic = createAnthropic({ apiKey: cfg.apiKey, baseURL: cfg.baseUrl });
      return {
        provider: 'anthropic',
        reasoning: anthropic(cfg.reasoningModel),
        fast: anthropic(cfg.fastModel),
      };
    }
    case 'openai-compatible': {
      const p = createOpenAICompatible({
        name: 'openai-compatible',
        baseURL: cfg.baseUrl,
        apiKey: cfg.apiKey,
      });
      return { provider: 'openai-compatible', reasoning: p(cfg.reasoningModel), fast: p(cfg.fastModel) };
    }
    case 'mock': {
      const model = () =>
        new MockLanguageModelV4({
          provider: 'mock',
          modelId: 'mock',
          doGenerate: async ({ responseFormat }) => {
            if (cfg.delayMs) await new Promise((r) => setTimeout(r, cfg.delayMs));
            const schema = responseFormat?.type === 'json' ? responseFormat.schema : undefined;
            return {
              content: [{ type: 'text', text: mockAnswer(cfg.response, schema as never) }],
              finishReason: { unified: 'stop', raw: 'stop' },
              usage: {
                inputTokens: { total: 10, noCache: 10, cacheRead: 0, cacheWrite: 0 },
                outputTokens: { total: 10, text: 10, reasoning: 0 },
              },
              warnings: [],
            };
          },
        });
      return { provider: 'mock', reasoning: model(), fast: model() };
    }
  }
}
