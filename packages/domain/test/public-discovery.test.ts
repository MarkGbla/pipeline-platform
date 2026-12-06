import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPublicDiscoveryService } from '../src';
import { startHarness, type Harness } from './harness';

let h: Harness;
beforeAll(async () => {
  h = await startHarness();
  await h.prisma.sdg.create({ data: { id: 6, code: 'SDG6', title: 'Clean Water' } });
});
afterAll(() => h?.stop());

const make = async (slug: string, state: string, visibility = 'PUBLIC') => {
  const owner = await h.user(`${slug}@example.org`);
  return h.prisma.project.create({
    data: {
      slug,
      name: `Water ${slug}`,
      summary: 'Clean water mapping',
      problem: 'Wells are unmapped',
      state: state as never,
      visibility: visibility as never,
      ownerUserId: owner.userId,
      sdgs: { create: { sdgId: 6 } },
    },
  });
};

describe('public discovery (leak tests)', () => {
  it('only approved public projects are visible; hidden ones 404 exactly like missing ones', async () => {
    const approved = await make('ok-water', 'APPROVED');
    await h.prisma.assessmentRun.create({
      data: {
        projectId: approved.id,
        standardVersion: '1.1.7',
        assessorVersion: '1',
        trigger: 'baseline',
        status: 'COMPLETED',
        isCurrent: true,
        metCount: 7,
        readiness: 78,
      },
    });
    for (const [slug, state, vis] of [
      ['draft-water', 'DRAFT'],
      ['pending-water', 'UNDER_REVIEW'],
      ['rejected-water', 'REJECTED'],
      ['suspended-water', 'SUSPENDED'],
      ['unlisted-water', 'APPROVED', 'UNLISTED'],
    ] as const)
      await make(slug, state, vis);
    const svc = createPublicDiscoveryService(h);

    const list = await svc.list({ q: 'water' });
    expect(list.items.map((p) => p.slug)).toEqual(['ok-water']);
    expect(list.items[0]!.assessment).toMatchObject({ readiness: 78, metCount: 7, kind: 'internal' });

    const missing = await svc.getBySlug('nope').catch((e) => e);
    for (const slug of [
      'draft-water',
      'pending-water',
      'rejected-water',
      'suspended-water',
      'unlisted-water',
    ]) {
      const err = await svc.getBySlug(slug).catch((e) => e);
      expect({ name: err.name, code: err.code, message: err.message }).toEqual({
        name: missing.name,
        code: missing.code,
        message: missing.message,
      });
    }
  });

  it('public responses contain only whitelisted fields', async () => {
    const profile = await createPublicDiscoveryService(h).getBySlug('ok-water');
    expect(Object.keys(profile).sort()).toEqual([
      'approvedAt',
      'assessment',
      'category',
      'dpgRegistryStatus',
      'intendedUsers',
      'license',
      'links',
      'maturity',
      'name',
      'ownerOrg',
      'problem',
      'sdgs',
      'showcase',
      'slug',
      'summary',
    ]);
    const card = (await createPublicDiscoveryService(h).list({})).items[0]!;
    expect(Object.keys(card).sort()).toEqual([
      'approvedAt',
      'assessment',
      'category',
      'comments',
      'maturity',
      'name',
      'sdgs',
      'showcase',
      'slug',
      'summary',
    ]);
  });
});

describe('showcase on public cards', () => {
  it('cards carry the image count and a wide cover, never storage keys', async () => {
    const p = await make('show-water', 'APPROVED');
    const mk = (kind: 'MOBILE' | 'DESKTOP', position: number) =>
      h.prisma.projectMedia.create({
        data: {
          projectId: p.id,
          key: `projects/k-${position}.webp`,
          kind,
          position,
          width: 10,
          height: 10,
          bytes: 1,
        },
      });
    await mk('MOBILE', 0);
    const wide = await mk('DESKTOP', 1);
    const svc = createPublicDiscoveryService(h);
    const card = (await svc.list({ q: 'water' })).items.find((i) => i.slug === 'show-water')!;
    expect(card.showcase).toEqual({ count: 2, cover: { id: wide.id, kind: 'DESKTOP' } });
    expect((await svc.getBySlug('show-water')).showcase.count).toBe(2);
    expect(JSON.stringify(await svc.list({}))).not.toContain('projects/k-');
  });
});
