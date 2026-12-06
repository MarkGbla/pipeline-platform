import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  avatarKey,
  createAvatarService,
  createPrivacyService,
  publicAvatar,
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
  normalize: async (input) => {
    if (input[0] !== 0x89) throw new Error('not an image');
    return { bytes: new Uint8Array([1, 2, 3]), width: 512, height: 512 };
  },
};
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47]);

beforeAll(async () => {
  h = await startHarness();
}, 120_000);
afterAll(() => h?.stop());

describe('profile photos', () => {
  const svc = () => createAvatarService({ uow: h.uow, storage, images });

  it('uploads, replaces and removes a photo; only the current one is served, and storage follows', async () => {
    const me = await h.user('photo@example.org');
    const first = await svc().upload(me, PNG);
    const [, id1] = first.avatarUrl.match(/\/([^/]+)$/)!;
    expect(objects.has(avatarKey(first.avatarUrl)!)).toBe(true);
    expect(await svc().servingKey(me.userId, id1!)).toBe(avatarKey(first.avatarUrl));

    const second = await svc().upload(me, PNG);
    expect(objects.has(avatarKey(first.avatarUrl)!)).toBe(false); // the old file is gone
    expect(await svc().servingKey(me.userId, id1!)).toBeNull();

    await h.prisma.userProfile.update({ where: { userId: me.userId }, data: { showAvatar: false } });
    expect(await svc().servingKey(me.userId, second.avatarUrl.split('/').pop()!)).toBeNull();

    await svc().remove(me);
    expect(objects.has(avatarKey(second.avatarUrl)!)).toBe(false);
    expect(await h.prisma.userProfile.findUnique({ where: { userId: me.userId } })).toMatchObject({
      avatarUrl: null,
      showAvatar: false,
    });
  });

  it('refuses non-images and oversize files', async () => {
    const me = await h.user('bad-photo@example.org');
    await expect(svc().upload(me, new Uint8Array([1, 2]))).rejects.toMatchObject({
      code: 'avatar.not_an_image',
    });
    await expect(svc().upload(me, new Uint8Array(5 * 1024 * 1024))).rejects.toMatchObject({
      code: 'avatar.size',
    });
  });

  it('never shows pasted external links, and falls back to the sign-in picture', () => {
    const profile = (avatarUrl: string | null, showAvatar = true) => ({ avatarUrl, showAvatar });
    expect(publicAvatar({ image: 'https://p/x.png', profile: profile('https://evil.example/t.gif') })).toBe(
      'https://p/x.png',
    );
    expect(publicAvatar({ image: null, profile: profile(null) })).toBeNull();
  });

  it('removes the photo file when an account deletion completes', async () => {
    const me = await h.user('leaving@example.org');
    const { avatarUrl } = await svc().upload(me, PNG);
    const admin = {
      ...(await h.user('privacy-admin@example.org', ['ADMIN'])),
      elevatedUntil: new Date(h.clock.now().getTime() + 600_000),
    };
    const privacy = createPrivacyService({ uow: h.uow, clock: h.clock, avatars: svc() });
    const req = await h.prisma.dataRequest.create({ data: { userId: me.userId, type: 'DELETION' } });
    await privacy.handle(admin, req.id, { status: 'COMPLETED', resolution: 'Deleted at their request.' });
    expect(objects.has(avatarKey(avatarUrl)!)).toBe(false);
  });
});
