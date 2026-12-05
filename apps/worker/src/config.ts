import { loadIntegrationsConfig } from '@pipeline/integrations';

export function loadWorkerConfig(env: NodeJS.ProcessEnv = process.env) {
  const need = (k: string) => {
    const v = env[k];
    if (!v) throw new Error(`${k} is not set`);
    return v;
  };
  return {
    databaseUrl: need('DATABASE_URL'),
    redisUrl: need('REDIS_URL'),
    concurrency: Number(env.WORKER_CONCURRENCY ?? 5),
    appUrl: env.APP_URL ?? env.AUTH_URL ?? 'http://localhost:3000',
    outboxPollMs: Number(env.OUTBOX_POLL_MS ?? 1000),
    /** How long a job lock lives without renewal; a crashed worker's job is retried after this. */
    lockMs: Number(env.WORKER_LOCK_MS ?? 30_000),
    /** Signs one-click unsubscribe links (the web app verifies them with the same secret). */
    authSecret: env.AUTH_SECRET,
    /** Readiness change (percentage points) that triggers a notification. */
    readinessThreshold: Number(env.READINESS_CHANGE_THRESHOLD ?? 10),
    integrations: loadIntegrationsConfig(env),
  };
}
export type WorkerConfig = ReturnType<typeof loadWorkerConfig>;
