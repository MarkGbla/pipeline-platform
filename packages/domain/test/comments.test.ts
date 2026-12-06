import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createAdmissionService,
  createCommentService,
  createModerationService,
  createPublicDiscoveryService,
} from '../src';
import { startHarness, type Harness } from './harness';

let h: Harness;
let owner: Awaited<ReturnType<Harness['user']>>;
let fan: Awaited<ReturnType<Harness['user']>>;
let noProfile: Awaited<ReturnType<Harness['user']>>;
let stranger: Awaited<ReturnType<Harness['user']>>;

beforeAll(async () => {
  h = await startHarness();
  owner = await h.user('c-owner@example.org');
  fan = await h.user('c-fan@example.org');
  noProfile = await h.user('c-nobody@example.org');
  stranger = await h.user('c-stranger@example.org');
  await h.prisma.userProfile.create({ data: { userId: fan.userId, displayName: 'Kofi Fan' } });
  await h.prisma.contributorProfile.create({
    data: { userId: fan.userId, handle: 'kofi', publicFields: [] },
  });
  await h.prisma.contributorProfile.create({ data: { userId: stranger.userId, handle: 'stranger' } });
  const p = await h.prisma.project.create({
    data: {
      slug: 'talked-about',
      name: 'Talked About',
      summary: 's',
      state: 'APPROVED',
      ownerUserId: owner.userId,
    },
  });
  await h.prisma.projectMembership.create({ data: { projectId: p.id, userId: owner.userId, role: 'OWNER' } });
  await h.prisma.project.create({
    data: { slug: 'hidden-draft', name: 'Draft', summary: 's', state: 'DRAFT' },
  });
}, 120_000);
afterAll(() => h?.stop());

const svc = () => createCommentService({ uow: h.uow, clock: h.clock });

describe('project comments', () => {
  it('needs a public profile, shows only what the author made public, and counts on cards', async () => {
    await expect(svc().post(noProfile, 'talked-about', { body: 'Nice work' })).rejects.toMatchObject({
      code: 'comment.needs_profile',
    });
    await expect(svc().post(fan, 'hidden-draft', { body: 'Nice work' })).rejects.toMatchObject({
      code: 'project.not_found',
    });
    await expect(
      svc().post(fan, 'talked-about', { body: 'FREE MONEY FOR EVERYONE RIGHT NOW' }),
    ).rejects.toMatchObject({
      code: 'comment.looks_like_spam',
    });
    await svc().post(fan, 'talked-about', { body: '  Love the offline mode.  ' });

    const anon = await svc().list('talked-about', { kind: 'anonymous' } as never);
    expect(anon.viewer).toBe('anonymous');
    expect(anon.comments).toMatchObject([
      {
        body: 'Love the offline mode.',
        author: { handle: 'kofi', name: null },
        mine: false,
        canRemove: false,
      },
    ]);
    await h.prisma.contributorProfile.update({
      where: { userId: fan.userId },
      data: { publicFields: ['name'] },
    });
    expect((await svc().list('talked-about', fan)).comments[0]).toMatchObject({
      author: { name: 'Kofi Fan' },
      mine: true,
      canRemove: true,
    });
    expect((await svc().list('talked-about', noProfile)).viewer).toBe('needsProfile');

    const cards = await createPublicDiscoveryService({ uow: h.uow }).list({});
    expect(cards.items.find((c) => c.slug === 'talked-about')?.comments).toBe(1);
  });

  it('lets the author or the project team remove a comment, nobody else', async () => {
    const { id } = await svc().post(fan, 'talked-about', { body: 'Second thought' });
    await expect(svc().remove(stranger, id)).rejects.toMatchObject({ code: 'comment.not_yours' });
    expect((await svc().list('talked-about', owner)).comments.every((c) => c.canRemove)).toBe(true);
    await svc().remove(owner, id);
    expect((await svc().list('talked-about', fan)).comments.map((c) => c.body)).not.toContain(
      'Second thought',
    );
    expect(await h.prisma.projectComment.findUnique({ where: { id } })).toMatchObject({ removedBy: 'team' });
  });

  it('can be reported; a moderator hides it, and reversing on appeal brings it back', async () => {
    const { id } = await svc().post(fan, 'talked-about', { body: 'Something rude' });
    const mod = createModerationService({
      uow: h.uow,
      clock: h.clock,
      admission: createAdmissionService({ uow: h.uow, clock: h.clock }),
    });
    await mod.report(stranger, { targetType: 'COMMENT', targetId: id, reason: 'harassment' });
    const admin = (email: string) =>
      h
        .user(email, ['ADMIN'])
        .then((a) => ({ ...a, elevatedUntil: new Date(h.clock.now().getTime() + 600_000) }));
    const [m1, m2] = [await admin('mod1@example.org'), await admin('mod2@example.org')];
    const report = (await mod.queue(m1)).reports.find((r) => r.targetId === id)!;
    expect(report.target).toContain('Something rude');
    const { actionId } = (await mod.decideReport(m1, report.id, {
      act: true,
      reason: 'Personal attack on a maintainer.',
    })) as {
      actionId: string;
    };
    expect((await svc().list('talked-about', fan)).comments.map((c) => c.body)).not.toContain(
      'Something rude',
    );

    const appeal = await mod.appeal(fan, actionId, 'I was quoting the issue tracker, not attacking anyone.');
    await mod.decideAppeal(m2, appeal.id, { reverse: true, note: 'Context shows it was a quote.' });
    expect((await svc().list('talked-about', fan)).comments.map((c) => c.body)).toContain('Something rude');
  });

  it("disappears with its author's account", async () => {
    await h.prisma.user.update({ where: { id: fan.userId }, data: { status: 'SUSPENDED' } });
    expect((await svc().list('talked-about', owner)).comments).toHaveLength(0);
    await h.prisma.user.update({ where: { id: fan.userId }, data: { status: 'ACTIVE' } });
  });
});
