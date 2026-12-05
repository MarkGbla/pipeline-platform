import { createServer, type IncomingMessage, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { generateText } from 'ai';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createModels } from '../src/ai/models';

/** A local stand-in for the OpenAI-compatible and Anthropic HTTP APIs: the real SDK adapters talk to it. */
type Seen = { path: string; headers: IncomingMessage['headers']; body: Record<string, unknown> };
const seen: Seen[] = [];
let fail = false;
let server: Server;
let base: string;

beforeAll(async () => {
  server = createServer((req, res) => {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => {
      const body = JSON.parse(raw || '{}') as Record<string, unknown>;
      seen.push({ path: req.url ?? '', headers: req.headers, body });
      res.setHeader('content-type', 'application/json');
      if (fail) return res.writeHead(500).end(JSON.stringify({ error: { message: 'down' } }));
      if (req.url === '/v1/chat/completions')
        return res.end(
          JSON.stringify({
            id: 'c1',
            object: 'chat.completion',
            created: 1,
            model: body.model,
            choices: [
              { index: 0, message: { role: 'assistant', content: '{"ok":true}' }, finish_reason: 'stop' },
            ],
            usage: { prompt_tokens: 12, completion_tokens: 3, total_tokens: 15 },
          }),
        );
      if (req.url === '/v1/messages')
        return res.end(
          JSON.stringify({
            id: 'm1',
            type: 'message',
            role: 'assistant',
            model: body.model,
            content: [{ type: 'text', text: '{"ok":true}' }],
            stop_reason: 'end_turn',
            usage: { input_tokens: 12, output_tokens: 3 },
          }),
        );
      res.writeHead(404).end('{}');
    });
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => new Promise<void>((r) => server.close(() => r())));

const adapters = () =>
  [
    {
      name: 'openai-compatible (Ollama, vLLM)',
      models: createModels({
        provider: 'openai-compatible',
        baseUrl: `${base}/v1`,
        apiKey: 'local-key',
        reasoningModel: 'qwen3:32b',
        fastModel: 'qwen3:8b',
      }),
      path: '/v1/chat/completions',
      auth: (h: Seen['headers']) => h.authorization === 'Bearer local-key',
    },
    {
      name: 'anthropic',
      models: createModels({
        provider: 'anthropic',
        apiKey: 'test-key',
        baseUrl: `${base}/v1`,
        reasoningModel: 'claude-opus-5-5',
        fastModel: 'claude-haiku-5-5',
      }),
      path: '/v1/messages',
      auth: (h: Seen['headers']) => h['x-api-key'] === 'test-key',
    },
  ] as const;

describe('AI model adapters (contract)', () => {
  for (const a of ['openai-compatible (Ollama, vLLM)', 'anthropic'])
    it(`${a}: sends the prompt to the configured model with its credentials and reports tokens`, async () => {
      fail = false;
      const ad = adapters().find((x) => x.name === a)!;
      for (const [tier, id] of [
        ['reasoning', ad.models.reasoning.modelId],
        ['fast', ad.models.fast.modelId],
      ] as const) {
        seen.length = 0;
        const out = await generateText({ model: ad.models[tier], prompt: 'Return JSON', maxRetries: 0 });
        expect(out.text).toBe('{"ok":true}');
        expect(out.usage.inputTokens).toBe(12);
        expect(out.usage.outputTokens).toBe(3);
        const req = seen.at(-1)!;
        expect(req.path).toBe(ad.path);
        expect(req.body.model).toBe(id);
        expect(ad.auth(req.headers)).toBe(true);
        expect(JSON.stringify(req.body)).toContain('Return JSON');
      }
    });

  it('a provider error surfaces as a rejection, so agents report "unavailable" instead of storing output', async () => {
    fail = true;
    for (const ad of adapters())
      await expect(generateText({ model: ad.models.fast, prompt: 'x', maxRetries: 0 })).rejects.toThrow();
    fail = false;
  });

  it('the mock adapter is deterministic and offline', async () => {
    const m = createModels({ provider: 'mock', response: '{"a":1}' });
    expect((await generateText({ model: m.reasoning, prompt: 'x' })).text).toBe('{"a":1}');
    expect(m.provider).toBe('mock');
  });
});
