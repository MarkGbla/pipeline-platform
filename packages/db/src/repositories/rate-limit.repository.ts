import type { DbClient } from '../client';

export function createRateLimitRepository(db: DbClient) {
  return {
    /** Counts one hit in the fixed window containing `now` and returns the window's count after the hit. */
    async hit(key: string, windowMs: number, now: Date) {
      const windowStart = new Date(Math.floor(now.getTime() / windowMs) * windowMs);
      const row = await db.rateLimitBucket.upsert({
        where: { key_windowStart: { key, windowStart } },
        create: { key, windowStart, count: 1 },
        update: { count: { increment: 1 } },
        select: { count: true },
      });
      return row.count;
    },
    prune: (before: Date) => db.rateLimitBucket.deleteMany({ where: { windowStart: { lt: before } } }),
  };
}
