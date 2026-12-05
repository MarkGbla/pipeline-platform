import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  MEDIA_LIMIT,
  createProjectMediaService,
  thumbKey,
  type ImageNormalizer,
  type ObjectStorage,
} from '../src';
import { startHarness, type Harness } from './harness';

let h: Harness;
const objects = new Map<string, Uint8Array>();
const storage: ObjectStorage = {
  presignUpload: async () => {
    throw new Error('unused');
  },
  put: async (key, body) => void objects.set(key, body),
  presignDownload: async (key) => `memory://${key}`,
  head: async (key) => (objects.has(key) ? {} : null),
  delete: async (key) => void objects.delete(key),
};
const images: ImageNormalizer = {
  normalize: async (input, opts) => {
    if (opts?.maxEdge) return { bytes: new Uint8Array([9]), width: 640, height: 400 }; // thumbnail of clean bytes
    if (input[0] !== 0x89) throw new Error('not an image');
    return { bytes: new Uint8Array([1, 2, 3]), width: 1600, height: 1000 };
  },
};
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47]);

let svc: ReturnType<typeof createProjectMediaService>;
beforeAll(async () => {
  h = await startHarness();
  svc = createProjectMediaService({ uow: h.uow, clock: h.clock, storage, images });
});
afterAll(() => h?.stop());

const project = async (slug: string, state = 'APPROVED') => {
  const owner = await h.user(`${slug}@example.org`);
  const p = await h.prisma.project.create({
    data: {
      slug,
      name: slug,
      state: state as never,
      members: { create: { userId: owner.userId, role: 'OWNER' } },
    },
  });
  return { owner, id: p.id };
};

describe('project showcase media', () => {
  it('the team adds, edits and removes images on an accepted project; storage follows', async () => {
    const { owner, id } = await project('media-ok');
    const m = await svc.add(owner, id, { data: PNG, kind: 'MOBILE', caption: ' Home screen ' });
    expect(m).toMatchObject({
      kind: 'MOBILE',
      caption: 'Home screen',
      width: 1600,
      height: 1000,
      position: 0,
    });
    expect(objects.size).toBe(2); // the image and its thumbnail
    const [full] = [...objects.keys()].filter((k) => !k.endsWith('-thumb.webp'));
    expect(objects.has(thumbKey(full!))).toBe(true);

    await svc.update(owner, id, m.id, { caption: 'Sign-up', position: 3 });
    const listed = await svc.listForOwner(owner, id);
    expect(listed.media[0]).toMatchObject({ caption: 'Sign-up', position: 3 });
    expect(listed.canEdit).toBe(true);

    // Public serving only while the project is public.
    expect(await svc.servingKey(m.id)).toMatch(/^projects\/.+\.webp$/);
    expect(await svc.servingKey(m.id, 'thumb')).toMatch(/-thumb\.webp$/);
    await h.prisma.project.update({ where: { id }, data: { visibility: 'UNLISTED' } });
    expect(await svc.servingKey(m.id)).toBeNull();

    await svc.remove(owner, id, m.id);
    expect(objects.size).toBe(0);
    expect(
      await h.prisma.auditEvent.count({ where: { targetId: id, action: { startsWith: 'project.media' } } }),
    ).toBe(3);
  });

  it('refuses outsiders, non-images, oversize files, projects not yet accepted, and more than the limit', async () => {
    const { owner, id } = await project('media-rules');
    const stranger = await h.user('stranger@example.org');
    await expect(svc.add(stranger, id, { data: PNG })).rejects.toMatchObject({ code: 'project.not_found' });
    await expect(svc.add(owner, id, { data: new Uint8Array([0x47, 0x49]) })).rejects.toMatchObject({
      code: 'media.not_an_image',
    });
    await expect(svc.add(owner, id, { data: new Uint8Array(4 * 1024 * 1024 + 1) })).rejects.toMatchObject({
      code: 'media.size',
    });
    await expect(svc.add(owner, id, { data: PNG, kind: 'POSTER' })).rejects.toMatchObject({
      code: 'media.kind',
    });

    const draft = await project('media-draft', 'UNDER_REVIEW');
    await expect(svc.add(draft.owner, draft.id, { data: PNG })).rejects.toMatchObject({
      code: 'media.project_not_live',
    });

    for (let i = 0; i < MEDIA_LIMIT; i++) await svc.add(owner, id, { data: PNG });
    await expect(svc.add(owner, id, { data: PNG })).rejects.toMatchObject({ code: 'media.limit' });
  });

  it('a stepped-up admin can remove an image (moderation); demo video accepts YouTube and Vimeo only', async () => {
    const { owner, id } = await project('media-mod');
    const m = await svc.add(owner, id, { data: PNG });
    const admin = await h.user('mod-admin@example.org', ['ADMIN']);
    await expect(svc.remove(admin, id, m.id)).rejects.toMatchObject({ code: 'auth.step_up_required' });
    await svc.remove(
      { ...admin, elevatedUntil: new Date(h.clock.now().getTime() + 600_000) },
      id,
      m.id,
      undefined,
      'report',
    );
    expect(
      await h.prisma.auditEvent.count({ where: { targetId: id, action: 'project.media.moderate_remove' } }),
    ).toBe(1);

    expect(await svc.setDemoVideo(owner, id, 'https://youtu.be/abc123')).toEqual({
      demoVideoUrl: 'https://youtu.be/abc123',
    });
    for (const bad of ['http://youtu.be/x', 'https://evil.example/watch', 'javascript:alert(1)'])
      await expect(svc.setDemoVideo(owner, id, bad)).rejects.toMatchObject({ code: 'media.video_url' });
    expect(await svc.setDemoVideo(owner, id, null)).toEqual({ demoVideoUrl: null });
  });
});

describe('public showcase listing', () => {
  it('lists media only for approved public projects', async () => {
    const { owner, id } = await project('media-public');
    await svc.add(owner, id, { data: PNG, caption: 'Dashboard' });
    expect((await svc.listPublic('media-public'))?.media.map((m) => m.caption)).toEqual(['Dashboard']);
    await h.prisma.project.update({ where: { id }, data: { state: 'SUSPENDED' } });
    expect(await svc.listPublic('media-public')).toBeNull();
  });
});
