import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  MODERATION_ACTION,
  createAdmissionService,
  createContributorService,
  createModerationService,
  type Actor,
} from '../src';
import { startHarness, type Harness } from './harness';

let h: Harness;
let mod: ReturnType<typeof createModerationService>;
let contributors: ReturnType<typeof createContributorService>;
let owner: Actor & { kind: 'user' };
let dev: Actor & { kind: 'user' };
let reporter: Actor & { kind: 'user' };
let modA: Actor;
let modB: Actor;
let projectId: string;
const elevated = (a: Actor & { kind: 'user' }): Actor => ({
  ...a,
  elevatedUntil: new Date(h.clock.now().getTime() + 3600_000),
});

beforeAll(async () => {
  h = await startHarness();
  owner = await h.user('owner@example.org');
  dev = await h.user('dev@example.org');
  reporter = await h.user('reporter@example.org');
  modA = elevated(await h.user('moda@example.org', ['ADMIN']));
  modB = elevated(await h.user('modb@example.org', ['ADMIN']));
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
  contributors = createContributorService({ uow: h.uow, clock: h.clock });
  await contributors.updateMine(dev, { handle: 'dev-one', publicFields: ['headline'] });
  mod = createModerationService({
    uow: h.uow,
    clock: h.clock,
    admission: createAdmissionService({ uow: h.uow, clock: h.clock }),
  });
}, 120_000);
afterAll(() => h?.stop());

describe('moderation (P2.9)', () => {
  it('only signed-in users report real public targets; the queue needs a moderator', async () => {
    await expect(
      mod.report({ kind: 'anonymous' } as Actor, {
        targetType: 'PROJECT',
        targetId: 'school',
        reason: 'spam',
      }),
    ).rejects.toMatchObject({
      kind: 'UNAUTHENTICATED',
    });
    await expect(
      mod.report(reporter, { targetType: 'PROJECT', targetId: 'nope', reason: 'spam' }),
    ).rejects.toMatchObject({
      code: 'report.target_not_found',
    });
    await mod.report(reporter, {
      targetType: 'PROJECT',
      targetId: 'school',
      reason: 'misleading',
      details: 'Claims to be certified',
    });
    await mod.report(reporter, { targetType: 'CONTRIBUTOR', targetId: 'Dev-One', reason: 'spam' });
    await expect(mod.queue(reporter)).rejects.toMatchObject({ kind: 'FORBIDDEN' });
    const { reports } = await mod.queue(modA);
    expect(reports.map((r) => r.target).sort()).toEqual(['@dev-one', 'School']);
  });

  it('hiding a profile notifies the contributor, who appeals once; a different moderator reverses it', async () => {
    const report = (await mod.queue(modA)).reports.find((r) => r.targetType === 'CONTRIBUTOR')!;
    const { actionId } = (await mod.decideReport(modA, report.id, {
      act: true,
      reason: 'Profile is advertising spam',
    })) as { actionId: string };
    await expect(contributors.publicPortfolio('dev-one')).rejects.toMatchObject({
      code: 'contributor.not_found',
    });
    expect(await h.prisma.outboxEvent.count({ where: { type: MODERATION_ACTION } })).toBe(1);

    await expect(mod.action(reporter, actionId)).rejects.toMatchObject({ code: 'moderation.not_found' });
    const seen = await mod.action(dev, actionId);
    expect(seen).not.toHaveProperty('decidedById');
    const { id: appealId } = await mod.appeal(dev, actionId, 'This is my real portfolio, not an ad.');
    await expect(mod.appeal(dev, actionId, 'Again, please look at this.')).rejects.toMatchObject({
      code: 'appeal.exists',
    });

    await expect(
      mod.decideAppeal(modA, appealId, { reverse: true, note: 'Reviewed again' }),
    ).rejects.toMatchObject({ code: 'appeal.self_review' });
    expect(await mod.decideAppeal(modB, appealId, { reverse: true, note: 'Links are to own work' })).toEqual({
      status: 'REVERSED',
    });
    expect((await contributors.publicPortfolio('dev-one')).handle).toBe('dev-one');
  });

  it('suspending a project uses admission moderation, and dismissing needs a reason', async () => {
    const report = (await mod.queue(modA)).reports[0]!;
    await expect(mod.decideReport(modA, report.id, { act: false, reason: 'no' })).rejects.toMatchObject({
      code: 'moderation.reason_required',
    });
    await mod.decideReport(modA, report.id, { act: true, reason: 'Falsely claims DPG certification' });
    expect((await h.prisma.project.findUniqueOrThrow({ where: { id: projectId } })).state).toBe('SUSPENDED');
    expect((await mod.queue(modA)).reports).toEqual([]);
  });

  it('rate limits reports', async () => {
    await h.prisma.project.update({ where: { id: projectId }, data: { state: 'APPROVED' } });
    for (let i = 0; i < 8; i++)
      await mod.report(reporter, { targetType: 'PROJECT', targetId: 'school', reason: 'other' });
    await expect(
      mod.report(reporter, { targetType: 'PROJECT', targetId: 'school', reason: 'other' }),
    ).rejects.toMatchObject({
      code: 'rate_limited.report',
    });
  });
});
