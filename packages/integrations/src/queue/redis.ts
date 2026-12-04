import { Redis } from 'ioredis';

/**
 * Redis connection for BullMQ. Works with `redis://` (Compose) and `rediss://` (Upstash, TLS).
 * BullMQ requires `maxRetriesPerRequest: null`; the server must run with `maxmemory-policy noeviction`.
 */
export function createRedisConnection(url: string, name = 'pipeline'): Redis {
  return new Redis(url, { maxRetriesPerRequest: null, enableReadyCheck: true, connectionName: name });
}

/** Fails fast on a misconfigured Redis: BullMQ silently loses jobs under eviction. */
export async function assertNoEviction(redis: Redis): Promise<void> {
  const res = (await redis.config('GET', 'maxmemory-policy').catch(() => null)) as string[] | null;
  // Managed Redis (e.g. Upstash) may refuse CONFIG; their eviction setting is checked in the provider console.
  if (res && res[1] && res[1] !== 'noeviction')
    throw new Error(`Redis maxmemory-policy is "${res[1]}"; BullMQ needs "noeviction"`);
}
