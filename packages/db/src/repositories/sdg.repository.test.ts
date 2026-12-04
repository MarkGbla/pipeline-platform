import { execSync } from 'node:child_process';
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { createPrismaClient, type PrismaClient } from '../client';
import { createUnitOfWork } from '../unit-of-work';

let pg: StartedPostgreSqlContainer;
let prisma: PrismaClient;

beforeAll(async () => {
  pg = await new PostgreSqlContainer('postgres:18-alpine').start();
  const url = pg.getConnectionUri();
  execSync('prisma migrate deploy', { env: { ...process.env, MIGRATE_DATABASE_URL: url }, stdio: 'pipe' });
  prisma = createPrismaClient(url);
}, 120_000);
afterAll(async () => {
  await prisma?.$disconnect();
  await pg?.stop();
});

it('lists SDGs ordered by id, with the public projection only', async () => {
  await prisma.sdg.createMany({
    data: [
      { id: 2, code: 'SDG2', title: 'Zero Hunger' },
      { id: 1, code: 'SDG1', title: 'No Poverty' },
    ],
  });
  const items = await createUnitOfWork(prisma).read.sdgs.list();
  expect(items).toEqual([
    { id: 1, code: 'SDG1', title: 'No Poverty' },
    { id: 2, code: 'SDG2', title: 'Zero Hunger' },
  ]);
});

it('rolls back every write in a failed unit of work', async () => {
  const uow = createUnitOfWork(prisma);
  await expect(
    uow.run(async (r) => {
      await r.outbox.add({ type: 'test.happened', aggregateId: 'a1', dedupeKey: 'test:a1' });
      throw new Error('boom');
    }),
  ).rejects.toThrow('boom');
  expect(await prisma.outboxEvent.count()).toBe(0);
});

it('rejects a duplicate outbox dedupe key', async () => {
  const { outbox } = createUnitOfWork(prisma).read;
  await outbox.add({ type: 't', aggregateId: 'a2', dedupeKey: 'dup' });
  await expect(outbox.add({ type: 't', aggregateId: 'a2', dedupeKey: 'dup' })).rejects.toThrow();
});
