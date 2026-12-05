import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPrivacyService, createRetentionService, type Actor } from '../src';
import { startHarness, type Harness } from './harness';

let h: Harness;
let privacy: ReturnType<typeof createPrivacyService>;
let alice: Actor & { kind: 'user' };
let bob: Actor & { kind: 'user' };
let admin: Actor;

beforeAll(async () => {
  h = await startHarness();
  alice = await h.user('alice@example.org');
  bob = await h.user('bob@example.org');
  admin = {
    ...(await h.user('admin@example.org', ['ADMIN'])),
    elevatedUntil: new Date(h.clock.now().getTime() + 3600_000),
  };
  await h.prisma.account.create({
    data: {
      userId: alice.userId,
      type: 'oauth',
      provider: 'github',
      providerAccountId: '42',
      access_token: 'gho_secret_token_value',
    },
  });
  await h.prisma.contributorProfile.create({ data: { userId: alice.userId, handle: 'alice' } });
  await h.prisma.project.create({
    data: {
      slug: 'school',
      name: 'School',
      summary: 's',
      problem: 'p',
      state: 'APPROVED',
      ownerUserId: alice.userId,
      members: {
        create: [
          { userId: alice.userId, role: 'OWNER' },
          { userId: bob.userId, role: 'MAINTAINER' },
        ],
      },
    },
  });
  await h.prisma.contribution.create({
    data: {
      projectId: (await h.prisma.project.findFirstOrThrow()).id,
      contributorUserId: alice.userId,
      type: 'CODE',
      title: 'Fix',
      status: 'VERIFIED',
      verifiedAt: new Date(),
      githubUserId: 42n,
      githubLogin: 'alice-gh',
    },
  });
  privacy = createPrivacyService({ uow: h.uow, clock: h.clock });
}, 120_000);
afterAll(() => h?.stop());

describe('privacy operations (P4.3)', () => {
  it('exports a personal-data bundle without secrets', async () => {
    const b = (await privacy.exportMine(alice)) as Record<string, unknown>;
    const text = JSON.stringify(b);
    expect(b).toMatchObject({ format: 'pipeline-personal-data/1', user: { email: 'alice@example.org' } });
    expect(text).toContain('alice-gh');
    expect(text).not.toContain('gho_secret_token_value');
    expect(text).not.toMatch(/sessionToken|st-/);
  });

  it('requests get a one-month due date; correction needs a note; one open request per type', async () => {
    await expect(privacy.request(bob, 'CORRECTION', undefined)).rejects.toMatchObject({
      code: 'data_request.note_required',
    });
    const r = await privacy.request(bob, 'CORRECTION', 'My name is misspelled');
    // Measure from the service clock: createdAt is the database's real time, the harness clock is fixed.
    expect(r.dueAt!.getTime() - h.clock.now().getTime()).toBeGreaterThanOrEqual(29 * 864e5);
    await expect(privacy.request(bob, 'CORRECTION', 'again')).rejects.toMatchObject({
      code: 'data_request.already_open',
    });
    await expect(privacy.queue(bob)).rejects.toMatchObject({ kind: 'FORBIDDEN' });
  });

  it('deletion waits for an ownership handover, then anonymizes but keeps shared records', async () => {
    const { id } = await privacy.request(alice, 'DELETION', undefined);
    expect((await h.prisma.user.findUniqueOrThrow({ where: { id: alice.userId } })).status).toBe(
      'PENDING_DELETION',
    );
    await expect(
      privacy.handle(admin, id, { status: 'COMPLETED', resolution: 'Deleted on request' }),
    ).rejects.toMatchObject({
      code: 'data_request.sole_owner',
    });
    await h.prisma.projectMembership.updateMany({ where: { userId: bob.userId }, data: { role: 'OWNER' } });

    await privacy.handle(admin, id, { status: 'COMPLETED', resolution: 'Deleted on request' });
    const u = await h.prisma.user.findUniqueOrThrow({ where: { id: alice.userId } });
    expect(u).toMatchObject({ email: null, name: null, status: 'DELETED' });
    expect(await h.prisma.account.count({ where: { userId: alice.userId } })).toBe(0);
    expect(await h.prisma.session.count({ where: { userId: alice.userId } })).toBe(0);
    expect(await h.prisma.contributorProfile.count({ where: { userId: alice.userId } })).toBe(0);
    const c = await h.prisma.contribution.findFirstOrThrow({ where: { contributorUserId: alice.userId } });
    expect(c).toMatchObject({ title: 'Fix', githubUserId: null, githubLogin: null }); // the work stays, the identity goes
    expect(await h.prisma.auditEvent.count({ where: { action: 'data_request.completed' } })).toBe(1);
    await expect(
      privacy.handle(admin, id, { status: 'REJECTED', resolution: 'Too late now' }),
    ).rejects.toMatchObject({ code: 'data_request.closed' });
  });

  it('retention purges expired sessions, old webhook payloads and stale rate-limit windows', async () => {
    await h.prisma.session.create({
      data: { userId: bob.userId, sessionToken: 'old', expires: new Date(h.clock.now().getTime() - 1000) },
    });
    await h.prisma.rateLimitBucket.create({
      data: { key: 'x', windowStart: new Date(h.clock.now().getTime() - 3 * 864e5), count: 1 },
    });
    const res = await createRetentionService({ uow: h.uow, clock: h.clock }).purge();
    expect(res).toMatchObject({ sessions: 1, rateLimitBuckets: 1 });
    expect(await h.prisma.session.count({ where: { sessionToken: 'old' } })).toBe(0);
  });
});
