import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createNotificationService,
  createOwnerService,
  createPublicDiscoveryService,
  PROJECT_APPROVED,
  type Actor,
} from '../src';
import { startHarness, type Harness } from './harness';

let h: Harness;
let maker: Actor & { kind: 'user' };
let quiet: Actor & { kind: 'user' };

beforeAll(async () => {
  h = await startHarness();
  maker = await h.user('maker@example.org');
  quiet = await h.user('quiet@example.org');
  await h.prisma.userProfile.create({ data: { userId: maker.userId, displayName: 'Ama Maker' } });
  await h.prisma.contributorProfile.create({
    data: { userId: maker.userId, handle: 'ama', publicFields: ['name', 'projects'] },
  });
  await h.prisma.contributorProfile.create({
    data: { userId: quiet.userId, handle: 'quiet', publicFields: [] },
  });
  const org = await h.prisma.organization.create({
    data: { slug: 'water-co', name: 'Water Co', type: 'NGO', verificationStatus: 'VERIFIED' },
  });
  await h.prisma.organization.create({ data: { slug: 'ghost', name: 'Ghost', type: 'NGO' } });
  const project = (
    slug: string,
    state: 'APPROVED' | 'DRAFT',
    owner: { ownerUserId?: string; ownerOrgId?: string },
  ) => h.prisma.project.create({ data: { slug, name: slug, summary: 's', problem: 'p', state, ...owner } });
  await project('ama-live', 'APPROVED', { ownerUserId: maker.userId });
  await project('ama-draft', 'DRAFT', { ownerUserId: maker.userId });
  await project('quiet-live', 'APPROVED', { ownerUserId: quiet.userId });
  await project('org-live', 'APPROVED', { ownerOrgId: org.id, ownerUserId: quiet.userId });
}, 120_000);
afterAll(() => h?.stop());

describe('owners', () => {
  const svc = () =>
    createOwnerService({
      uow: h.uow,
      clock: h.clock,
      discovery: createPublicDiscoveryService({ uow: h.uow }),
    });

  it('names a person on their project only when they show their projects; organizations always', async () => {
    expect(await svc().ofProject('ama-live')).toEqual({ kind: 'person', handle: 'ama', name: 'Ama Maker' });
    expect(await svc().ofProject('quiet-live')).toBeNull();
    expect(await svc().ofProject('org-live')).toMatchObject({
      kind: 'org',
      slug: 'water-co',
      verified: true,
    });
    await expect(svc().ofProject('ama-draft')).rejects.toMatchObject({ code: 'project.not_found' });
  });

  it("lists only public projects a person chose to show, never an organization's", async () => {
    expect(await svc().personProjects('ama')).toMatchObject({
      shown: true,
      total: 1,
      items: [{ slug: 'ama-live' }],
    });
    expect(await svc().personProjects('quiet')).toEqual({ shown: false, items: [], total: 0 });
  });

  it('nudges owners whose profile cannot show their public projects yet', async () => {
    expect(await svc().profileNudge(maker)).toBeNull();
    expect(await svc().profileNudge(quiet)).toEqual({ kind: 'projects', projects: 1, handle: 'quiet' });
    const fresh = await h.user('fresh@example.org');
    expect(await svc().profileNudge(fresh)).toBeNull();
    await h.prisma.project.create({
      data: {
        slug: 'fresh-live',
        name: 'Fresh',
        summary: 's',
        problem: 'p',
        state: 'APPROVED',
        ownerUserId: fresh.userId,
      },
    });
    expect(await svc().profileNudge(fresh)).toEqual({ kind: 'create', projects: 1 });
  });

  it('shows verified organizations or ones with public work; hides the rest', async () => {
    expect(await svc().organization('water-co')).toMatchObject({
      total: 1,
      projects: [{ slug: 'org-live' }],
    });
    await expect(svc().organization('ghost')).rejects.toMatchObject({ code: 'org.not_found' });
  });

  it('gives stepped-up admins every owner with every project state', async () => {
    await expect(svc().directory(maker)).rejects.toMatchObject({ kind: 'FORBIDDEN' });
    const admin = await h.user('admin@example.org', ['ADMIN']);
    await expect(svc().directory(admin)).rejects.toThrow();
    const rows = await svc().directory({
      ...admin,
      elevatedUntil: new Date(h.clock.now().getTime() + 600_000),
    });
    expect(rows.find((r) => r.name === 'Ama Maker')).toMatchObject({
      kind: 'person',
      detail: 'maker@example.org',
      counts: { live: 1, draft: 1, review: 0, other: 0 },
    });
    expect(rows.find((r) => r.kind === 'org')).toMatchObject({ name: 'Water Co', counts: { live: 1 } });
    expect(
      (
        await svc().directory(
          { ...admin, elevatedUntil: new Date(h.clock.now().getTime() + 600_000) },
          'water',
        )
      ).length,
    ).toBe(1);
  });

  it('sends one "share your profile" notice when a project is accepted, only if the profile cannot show it', async () => {
    const notifications = createNotificationService({ uow: h.uow, appUrl: 'http://x', clock: h.clock });
    const newcomer = await h.user('newcomer@example.org');
    const accepted = (slug: string, owner: string) =>
      h.prisma.project.create({
        data: {
          slug,
          name: slug,
          summary: 's',
          problem: 'p',
          state: 'APPROVED',
          ownerUserId: owner,
          members: { create: { userId: owner, role: 'OWNER' } },
        },
      });
    const fresh = await accepted('newcomer-live', newcomer.userId);
    await notifications.projectDecision(fresh.id, PROJECT_APPROVED, {}, 'k1');
    await notifications.projectDecision(fresh.id, PROJECT_APPROVED, {}, 'k2'); // retried or re-approved: still once
    const shared = (userId: string) =>
      h.prisma.notification.findMany({ where: { recipientUserId: userId, type: 'profile.share' } });
    expect(await shared(newcomer.userId)).toMatchObject([
      { title: 'Share newcomer-live from your Pipeline profile', link: '/workspace/profile' },
    ]);
    const shown = await accepted('ama-second', maker.userId);
    await notifications.projectDecision(shown.id, PROJECT_APPROVED, {}, 'k3');
    expect(await shared(maker.userId)).toEqual([]);
  });

  it('lists only pages the public can open in the sitemap', async () => {
    const paths = Object.values(await svc().sitemap())
      .flat()
      .map((e) => e.path);
    expect(paths).toEqual(
      expect.arrayContaining(['/projects/ama-live', '/contributors/ama', '/orgs/water-co']),
    );
    // A draft, a profile that publishes nothing, and an unverified org with no public project stay out.
    for (const hidden of ['/projects/ama-draft', '/contributors/quiet', '/orgs/ghost'])
      expect(paths).not.toContain(hidden);
  });
});
