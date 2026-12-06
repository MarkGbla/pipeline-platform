import type { Repositories } from '@pipeline/db';
import { RateLimitedError } from './errors';

/** Anti-abuse limits (fixed windows, counted in Postgres so every web and worker replica shares them). */
export const LIMITS = {
  assignmentRequest: { limit: 10, windowMs: 24 * 3600_000 },
  report: { limit: 10, windowMs: 3600_000 },
  comment: { limit: 10, windowMs: 3600_000 },
  projectUpdate: { limit: 10, windowMs: 24 * 3600_000 },
  assistant: { limit: 20, windowMs: 3600_000 },
  signInEmail: { limit: 5, windowMs: 3600_000 },
  // Per IP, so rotating addresses doesn't get around the per-address limit.
  signInIp: { limit: 20, windowMs: 3600_000 },
  // Uncached public searches per IP (repeats are served by the CDN).
  publicSearch: { limit: 120, windowMs: 60_000 },
  // Webhook deliveries per source IP, checked before reading the body or the signature. GitHub sends from a few
  // shared addresses, so this sits well above a legitimate burst (load test: 500/min) and only stops floods.
  webhookIp: { limit: 1200, windowMs: 60_000 },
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

/**
 * For anonymous endpoints (public search, webhooks) where no other service call writes. Skips when the IP is unknown.
 * No transaction: the hit is one atomic upsert, and a burst of webhooks shouldn't hold a pooled connection each.
 */
export function createRateLimitService({
  uow,
  clock,
}: {
  uow: { read: Pick<Repositories, 'rateLimits'> };
  clock: { now(): Date };
}) {
  return {
    check: async (kind: keyof typeof LIMITS, subject: string | undefined) => {
      if (subject) await enforceLimit(uow.read, kind, subject, clock.now());
    },
  };
}
