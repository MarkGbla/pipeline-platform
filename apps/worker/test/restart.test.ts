import { execSync, spawn, type ChildProcess } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createPrismaClient, createUnitOfWork, type PrismaClient } from '@pipeline/db';
import { createSummaryService, type Actor } from '@pipeline/domain';
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { GenericContainer, type StartedTestContainer } from 'testcontainers';
import { afterAll, beforeAll, expect, it } from 'vitest';

const root = fileURLToPath(new URL('../../..', import.meta.url));
const workerDir = fileURLToPath(new URL('..', import.meta.url));
let pg: StartedPostgreSqlContainer;
let redis: StartedTestContainer;
let prisma: PrismaClient;
let env: NodeJS.ProcessEnv;
const children: ChildProcess[] = [];

const startWorker = () => {
  // Own process group, so a kill reaches the node process behind the npx/tsx wrappers.
  const child = spawn('npx', ['tsx', 'src/index.ts'], {
    cwd: workerDir,
    env,
    stdio: 'ignore',
    detached: true,
  });
  children.push(child);
  return child;
};
const crash = (child: ChildProcess) => process.kill(-child.pid!, 'SIGKILL');
const waitFor = async <T>(fn: () => Promise<T | undefined | null | false>, ms = 60_000): Promise<T> => {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const v = await fn();
    if (v) return v;
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('timed out waiting');
};

beforeAll(async () => {
  [pg, redis] = await Promise.all([
    new PostgreSqlContainer('postgres:18-alpine').start(),
    new GenericContainer('redis:8-alpine')
      .withCommand(['redis-server', '--maxmemory-policy', 'noeviction'])
      .withExposedPorts(6379)
      .start(),
  ]);
  const url = pg.getConnectionUri();
  execSync('pnpm --filter @pipeline/db migrate', {
    cwd: root,
    env: { ...process.env, MIGRATE_DATABASE_URL: url },
    stdio: 'pipe',
  });
  execSync('pnpm --filter @pipeline/agents exec tsx src/migrate.ts', {
    cwd: root,
    env: { ...process.env, MIGRATE_DATABASE_URL: url },
    stdio: 'pipe',
  });
  prisma = createPrismaClient(url);
  env = {
    ...process.env,
    DATABASE_URL: url,
    REDIS_URL: `redis://${redis.getHost()}:${redis.getMappedPort(6379)}`,
    AI_PROVIDER: 'mock',
    MOCK_AI_RESPONSE: JSON.stringify({ summary: 'ok', keywords: ['k'] }),
    MOCK_AI_DELAY_MS: '4000', // long enough to kill the worker mid-call
    WORKER_LOCK_MS: '2000',
    OUTBOX_POLL_MS: '200',
    LOG_LEVEL: 'warn',
  };
}, 180_000);

afterAll(async () => {
  for (const c of children) {
    try {
      crash(c);
    } catch {
      // already gone
    }
  }
  await prisma?.$disconnect();
  await Promise.all([pg?.stop(), redis?.stop()]);
});

it('survives a worker crash mid-job with no duplicate side effects', async () => {
  const uow = createUnitOfWork(prisma);
  const summaries = createSummaryService({ uow });
  const user: Actor = { kind: 'user', userId: '01a24288-d6c5-738b-b432-715a87466d37', platformRoles: [] };
  const { jobId } = await summaries.request(user, 'Text that the worker will summarize.');

  const first = startWorker();
  await waitFor(async () => (await uow.read.jobs.findById(jobId))?.status === 'RUNNING');
  crash(first); // crash during the (slow) model call

  startWorker();
  const waiting = await waitFor(async () => {
    const j = await uow.read.jobs.findById(jobId);
    return j?.status === 'WAITING_FOR_INPUT' ? j : null;
  });
  expect(waiting.attempts).toBe(2); // the stalled job was picked up again
  expect(await prisma.outboxEvent.count()).toBe(1);
  expect(await prisma.agentRun.count({ where: { jobId, status: 'succeeded' } })).toBe(1);

  await summaries.requestResume(user, jobId, true);
  const done = await waitFor(async () => {
    const j = await uow.read.jobs.findById(jobId);
    return j?.status === 'SUCCEEDED' ? j : null;
  });
  expect(done.result).toMatchObject({ summary: 'ok', approved: true });
  expect(await prisma.agentRun.count({ where: { jobId } })).toBe(1); // resume did not call the model again
}, 120_000);
