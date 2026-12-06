import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createActivityService, createJobMonitorService, type Actor } from '../src';
import { startHarness, type Harness } from './harness';

let h: Harness;
let owner: Actor & { kind: 'user' };
let dev: Actor & { kind: 'user' };
let shy: Actor & { kind: 'user' };
let projectId: string;

beforeAll(async () => {
  h = await startHarness();
  owner = await h.user('owner@example.org');
  dev = await h.user('dev@example.org');
  shy = await h.user('shy@example.org');
  const p = await h.prisma.project.create({
    data: {
      slug: 'school',
      name: 'School',
      summary: 'Open school records',
      problem: 'Paper records',
      state: 'APPROVED',
      ownerUserId: owner.userId,
      members: { create: { userId: owner.userId, role: 'OWNER' } },
    },
  });
  projectId = p.id;
  await h.prisma.contributorProfile.create({
    data: { userId: dev.userId, handle: 'dev-one', publicAttribution: true },
  });
  await h.prisma.contributorProfile.create({
    data: { userId: shy.userId, handle: 'shy-one', publicAttribution: false },
  });
  const c = (userId: string, title: string, daysAgo: number) =>
    h.prisma.contribution.create({
      data: {
        projectId,
        contributorUserId: userId,
        type: 'CODE',
        title,
        status: 'VERIFIED',
        verifiedAt: new Date(h.clock.now().getTime() - daysAgo * 86400_000),
      },
    });
  await c(dev.userId, 'Add license', 1);
  await c(shy.userId, 'Fix typo', 2);
  await c(dev.userId, 'Old docs', 200);
}, 120_000);
afterAll(() => h?.stop());

describe('activity feeds (P2.10)', () => {
  const svc = () => createActivityService({ uow: h.uow, clock: h.clock });

  it('public feed names only opted-in contributors; active count uses the 90-day window', async () => {
    const feed = await svc().publicFeed('school');
    expect(feed.activeContributors).toBe(2);
    expect(feed.windowDays).toBe(90);
    const who = Object.fromEntries(feed.items.map((i) => [i.text, i.who]));
    expect(who).toMatchObject({ 'Add license': 'dev-one', 'Fix typo': null });
    await expect(svc().publicFeed('missing')).rejects.toMatchObject({ code: 'project.not_found' });
  });

  it('public contributors name only opted-in people and count the rest', async () => {
    const c = await svc().publicContributors('school');
    expect(c.people).toMatchObject([{ source: 'pipeline', handle: 'dev-one', image: null, count: 2 }]);
    expect(c.others).toBe(1);
    expect((await svc().publicContributors('school', 0)).others).toBe(2);
    for (const [status, ghId] of [
      ['UNCLAIMED', 7n],
      ['REVOKED', 8n],
    ] as const)
      await h.prisma.contribution.create({
        data: {
          projectId,
          githubUserId: ghId,
          githubLogin: `gh${ghId}`,
          type: 'CODE',
          title: 'PR',
          status,
          verifiedAt: h.clock.now(),
        },
      });
    // Merged PRs from unlinked GitHub accounts show their public GitHub identity (newest first); revoked ones don't.
    expect(await svc().publicContributors('school')).toMatchObject({
      people: [
        { source: 'github', login: 'gh7', githubId: '7', count: 1 },
        { source: 'pipeline', handle: 'dev-one' },
      ],
      others: 1,
    });
    expect((await svc().publicFeed('school')).activeContributors).toBe(3);
    await expect(svc().publicContributors('missing')).rejects.toMatchObject({ code: 'project.not_found' });
  });

  it('team feed is private', async () => {
    expect((await svc().projectFeed(owner, projectId)).items.length).toBe(3);
    await expect(svc().projectFeed(dev, projectId)).rejects.toMatchObject({ code: 'project.not_found' });
  });
});

describe('job monitor (P2.10)', () => {
  it('retries a failed job through the outbox once, audited; needs a stepped-up admin', async () => {
    const admin = {
      ...(await h.user('admin@example.org', ['ADMIN'])),
      elevatedUntil: new Date(h.clock.now().getTime() + 600_000),
    };
    const jobs = createJobMonitorService({ uow: h.uow, clock: h.clock });
    const failed = await h.uow.run((r) =>
      r.jobs.recordFailure({
        name: 'notification.email',
        jobId: 'notification.email:x',
        input: { aggregateId: 'x', payload: {}, jobId: 'notification.email:x' },
        error: 'smtp down',
      }),
    );
    await expect(jobs.overview(owner)).rejects.toMatchObject({ kind: 'FORBIDDEN' });
    expect((await jobs.overview(admin)).failed.map((j) => j.id)).toEqual([failed.id]);

    const { retriedAs } = await jobs.retry(admin, failed.id);
    expect(await h.prisma.outboxEvent.findUnique({ where: { dedupeKey: retriedAs } })).toMatchObject({
      type: 'notification.email',
      aggregateId: 'x',
    });
    await expect(jobs.discard(admin, failed.id)).rejects.toMatchObject({ code: 'job.already_closed' });
    expect((await jobs.overview(admin)).failed).toEqual([]);
    expect(await h.prisma.auditEvent.count({ where: { action: 'job.retry' } })).toBe(1);
  });

  it('sums agent runs per agent and lists them with project names, for admins only', async () => {
    const admin = {
      ...(await h.user('agents-admin@example.org', ['ADMIN'])),
      elevatedUntil: new Date(h.clock.now().getTime() + 600_000),
    };
    const jobs = createJobMonitorService({ uow: h.uow, clock: h.clock });
    const base = {
      agentName: 'compliance-eligibility',
      trigger: 'screening',
      provider: 'mock',
      model: 'mock',
    };
    await h.uow.run(async (r) => {
      await r.agentRuns.record({
        ...base,
        projectId,
        latencyMs: 100,
        status: 'succeeded',
        inputTokens: 10,
        outputTokens: 5,
      });
      await r.agentRuns.record({ ...base, projectId, latencyMs: 300, status: 'failed', error: 'bad output' });
    });
    await expect(jobs.agents(owner)).rejects.toMatchObject({ kind: 'FORBIDDEN' });
    const a = await jobs.agents(admin);
    expect(a.agents.find((x) => x.name === 'compliance-eligibility')).toMatchObject({
      runs: 2,
      failed: 1,
      tokens: 15,
      avgLatencyMs: 200,
    });
    expect(a.runs[0]).toMatchObject({ status: 'failed', error: 'bad output', project: expect.any(String) });
    expect((await jobs.agents(admin, { status: 'succeeded' })).runs.map((r) => r.status)).toEqual([
      'succeeded',
    ]);
  });
});
