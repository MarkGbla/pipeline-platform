import type { UnitOfWork } from '@pipeline/db';
import type { ImageNormalizer } from '../ports/image';
import type { ObjectStorage } from '../ports/object-storage';
import type { Actor } from '../shared/actor';
import { UnauthenticatedError, ValidationError } from '../shared/errors';
import { auditActor, auditMeta, type RequestMeta } from '../shared/request-meta';

export const AVATAR_MAX_INPUT_BYTES = 4 * 1024 * 1024;
const PATH = '/api/v1/public/avatars/';
const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const OWN = new RegExp(`^${PATH}(${UUID})/(${UUID})$`);

/** The storage key behind an avatar URL we issued, or null for anything else (old provider links, blanks). */
export const avatarKey = (url: string | null | undefined) => {
  const m = url?.match(OWN);
  return m ? `avatars/${m[1]}/${m[2]}.webp` : null;
};

/**
 * The picture a person shows in public: their uploaded photo while "show photo" is on, else their sign-in
 * provider's picture, else null (the page draws Pip). Pasted external links are never shown.
 */
export const publicAvatar = (u: {
  image?: string | null;
  profile?: { avatarUrl: string | null; showAvatar: boolean } | null;
}) => (u.profile?.showAvatar && avatarKey(u.profile.avatarUrl) ? u.profile.avatarUrl : (u.image ?? null));

/** Profile photos: re-encoded on our server (metadata stripped), stored privately, served from our own domain. */
export function createAvatarService({
  uow,
  storage,
  images,
}: {
  uow: UnitOfWork;
  storage: ObjectStorage;
  images: ImageNormalizer;
}) {
  const current = async (userId: string) =>
    (await uow.read.owners.person(userId))?.profile?.avatarUrl ?? null;
  const record = (actor: Actor & { kind: 'user' }, action: string, meta?: RequestMeta) =>
    uow.run((r) =>
      r.audit.record({
        ...auditActor(actor),
        ...auditMeta(meta),
        action,
        targetType: 'user',
        targetId: actor.userId,
      }),
    );

  return {
    async upload(actor: Actor, data: Uint8Array, meta?: RequestMeta) {
      if (actor.kind !== 'user') throw new UnauthenticatedError();
      if (data.byteLength === 0 || data.byteLength > AVATAR_MAX_INPUT_BYTES)
        throw new ValidationError('avatar.size');
      let img;
      try {
        img = await images.normalize(data, { maxEdge: 512, quality: 82 });
      } catch {
        throw new ValidationError('avatar.not_an_image');
      }
      const id = crypto.randomUUID();
      const url = `${PATH}${actor.userId}/${id}`;
      const before = avatarKey(await current(actor.userId));
      await storage.put(avatarKey(url)!, img.bytes, 'image/webp');
      try {
        // Uploading a photo is choosing to show it; "show photo" can still be turned off afterwards.
        await uow.run((r) => r.users.upsertProfile(actor.userId, { avatarUrl: url, showAvatar: true }));
      } catch (e) {
        await storage.delete(avatarKey(url)!).catch(() => undefined);
        throw e;
      }
      if (before) await storage.delete(before).catch(() => undefined);
      await record(actor, 'user.avatar.upload', meta);
      return { avatarUrl: url };
    },

    async remove(actor: Actor, meta?: RequestMeta) {
      if (actor.kind !== 'user') throw new UnauthenticatedError();
      const before = avatarKey(await current(actor.userId));
      await uow.run((r) => r.users.upsertProfile(actor.userId, { avatarUrl: null, showAvatar: false }));
      if (before) await storage.delete(before).catch(() => undefined);
      await record(actor, 'user.avatar.remove', meta);
      return { avatarUrl: null };
    },

    /** Storage key for a public avatar request: only the person's current photo, only while they show it. */
    async servingKey(userId: string, id: string) {
      const u = await uow.read.owners.person(userId);
      if (!u || u.status !== 'ACTIVE' || !u.profile?.showAvatar) return null;
      const key = avatarKey(u.profile.avatarUrl);
      return key && key === `avatars/${userId}/${id}.webp` ? key : null;
    },

    /**
     * Account deletion: finds the photo file now (before the profile is anonymized) and returns the step that
     * removes it, to run once the deletion has committed.
     */
    async purgeLater(userId: string) {
      const key = avatarKey(await current(userId));
      return async () => {
        if (key) await storage.delete(key).catch(() => undefined);
      };
    },
  };
}
export type AvatarService = ReturnType<typeof createAvatarService>;
