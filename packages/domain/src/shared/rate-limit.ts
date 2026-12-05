import type { Repositories } from '@pipeline/db';
import { RateLimitedError } from './errors';

/** Anti-abuse limits (fixed windows, counted in Postgres so every web and worker replica shares them). */
export const LIMITS = {
  assignmentRequest: { limit: 10, windowMs: 24 * 3600_000 },
  report: { limit: 10, windowMs: 3600_000 },
  assistant: { limit: 20, windowMs: 3600_000 },
  signInEmail: { limit: 5, windowMs: 3600_000 },
} as const;

export async function enforceLimit(
  r: Pick<Repositories, 'rateLimits'>,
  kind: keyof typeof LIMITS,
  subject: string,
  now: Date,
) {
  const { limit, windowMs } = LIMITS[kind];
  if ((await r.rateLimits.hit(`${kind}:${subject}`, windowMs, now)) > limit)
    throw new RateLimitedError(`rate_limited.${kind}`);
}
