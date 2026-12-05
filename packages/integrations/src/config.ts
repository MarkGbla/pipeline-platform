import { z } from 'zod';
import type { AiConfig } from './ai/models';

/** Parses adapter configuration from the environment. Only the composition roots call this. */
const Env = z.object({
  EMAIL_PROVIDER: z.enum(['smtp', 'cloudflare']).default('smtp'),
  EMAIL_FROM: z.string().default('Pipeline <no-reply@localhost>'),
  SMTP_URL: z.string().default('smtp://localhost:1025'),
  CLOUDFLARE_ACCOUNT_ID: z.string().optional(),
  CLOUDFLARE_EMAIL_API_TOKEN: z.string().optional(),

  S3_ENDPOINT: z.string().optional(),
  S3_REGION: z.string().default('auto'),
  S3_BUCKET: z.string().default('pipeline'),
  S3_ACCESS_KEY_ID: z.string().default('local-s3'),
  S3_SECRET_ACCESS_KEY: z.string().default('local-s3-secret'),
  S3_FORCE_PATH_STYLE: z.stringbool().default(false),
  UPLOAD_MAX_BYTES: z.coerce
    .number()
    .int()
    .positive()
    .default(10 * 1024 * 1024),

  GITHUB_APP_ID: z.string().optional(),
  GITHUB_APP_PRIVATE_KEY: z.string().optional(),
  GITHUB_APP_SLUG: z.string().optional(),
  GITHUB_APP_CLIENT_ID: z.string().optional(),
  GITHUB_APP_CLIENT_SECRET: z.string().optional(),
  GITHUB_WEBHOOK_SECRET: z.string().optional(),

  AI_PROVIDER: z.enum(['anthropic', 'openai-compatible', 'mock']).default('mock'),
  AI_REASONING_MODEL: z.string().default('claude-sonnet-5-5'),
  AI_FAST_MODEL: z.string().default('claude-haiku-5-5'),
  ANTHROPIC_API_KEY: z.string().optional(),
  OPENAI_COMPATIBLE_BASE_URL: z.string().optional(),
  OPENAI_COMPATIBLE_API_KEY: z.string().optional(),
  MOCK_AI_RESPONSE: z.string().optional(),
  MOCK_AI_DELAY_MS: z.coerce.number().int().nonnegative().default(0),
});

export function loadIntegrationsConfig(env: Record<string, string | undefined>) {
  const e = Env.parse(env);
  const need = (v: string | undefined, name: string) => {
    if (!v) throw new Error(`${name} is required for the selected provider`);
    return v;
  };
  const ai: AiConfig =
    e.AI_PROVIDER === 'anthropic'
      ? {
          provider: 'anthropic',
          apiKey: need(e.ANTHROPIC_API_KEY, 'ANTHROPIC_API_KEY'),
          reasoningModel: e.AI_REASONING_MODEL,
          fastModel: e.AI_FAST_MODEL,
        }
      : e.AI_PROVIDER === 'openai-compatible'
        ? {
            provider: 'openai-compatible',
            baseUrl: need(e.OPENAI_COMPATIBLE_BASE_URL, 'OPENAI_COMPATIBLE_BASE_URL'),
            apiKey: e.OPENAI_COMPATIBLE_API_KEY,
            reasoningModel: e.AI_REASONING_MODEL,
            fastModel: e.AI_FAST_MODEL,
          }
        : { provider: 'mock', response: e.MOCK_AI_RESPONSE ?? '{}', delayMs: e.MOCK_AI_DELAY_MS };
  return {
    email:
      e.EMAIL_PROVIDER === 'cloudflare'
        ? {
            provider: 'cloudflare' as const,
            accountId: need(e.CLOUDFLARE_ACCOUNT_ID, 'CLOUDFLARE_ACCOUNT_ID'),
            apiToken: need(e.CLOUDFLARE_EMAIL_API_TOKEN, 'CLOUDFLARE_EMAIL_API_TOKEN'),
            from: e.EMAIL_FROM,
          }
        : { provider: 'smtp' as const, url: e.SMTP_URL, from: e.EMAIL_FROM },
    storage: {
      endpoint: e.S3_ENDPOINT,
      region: e.S3_REGION,
      bucket: e.S3_BUCKET,
      accessKeyId: e.S3_ACCESS_KEY_ID,
      secretAccessKey: e.S3_SECRET_ACCESS_KEY,
      forcePathStyle: e.S3_FORCE_PATH_STYLE,
      maxUploadBytes: e.UPLOAD_MAX_BYTES,
      allowedContentTypes: [
        'application/pdf',
        'image/png',
        'image/jpeg',
        'image/webp',
        'text/plain',
        'text/markdown',
      ],
    },
    github:
      e.GITHUB_APP_ID && e.GITHUB_APP_PRIVATE_KEY
        ? {
            appId: e.GITHUB_APP_ID,
            privateKey: e.GITHUB_APP_PRIVATE_KEY.replace(/\\n/g, '\n'),
            slug: e.GITHUB_APP_SLUG ?? '',
            clientId: e.GITHUB_APP_CLIENT_ID,
            clientSecret: e.GITHUB_APP_CLIENT_SECRET,
            webhookSecret: e.GITHUB_WEBHOOK_SECRET ?? '',
          }
        : null,
    ai,
  };
}
export type IntegrationsConfig = ReturnType<typeof loadIntegrationsConfig>;
