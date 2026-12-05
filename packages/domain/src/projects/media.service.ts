import type { UnitOfWork } from '@pipeline/db';
import { authorize } from '../authz/guard';
import { can } from '../authz/resolve';
import type { Clock } from '../ports/clock';
import type { ImageNormalizer } from '../ports/image';
import type { ObjectStorage } from '../ports/object-storage';
import type { Actor } from '../shared/actor';
import { ConflictError, NotFoundError, UnauthenticatedError, ValidationError } from '../shared/errors';
import { auditActor, auditMeta, type RequestMeta } from '../shared/request-meta';
import { loadProjectForAuthz } from './project.service';

/** A small copy for cards and previews, stored next to the full image (a dozen covers on Explore stay light). */
export const thumbKey = (key: string) => key.replace(/\.webp$/, '-thumb.webp');
const THUMB = { maxEdge: 640, quality: 72 };

export const MEDIA_LIMIT = 12;
/** Uploads go through the web server (re-encoded there), so they stay under serverless body limits. */
export const MEDIA_MAX_INPUT_BYTES = 4 * 1024 * 1024;
const KINDS = ['DESKTOP', 'MOBILE', 'PHOTO'] as const;
export type MediaKind = (typeof KINDS)[number];
const VIDEO_HOSTS = [
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtu.be',
  'vimeo.com',
  'www.vimeo.com',
];

type Deps = { uow: UnitOfWork; clock: Clock; storage: ObjectStorage; images: ImageNormalizer };

const caption = (c: string | undefined) => {
  const v = (c ?? '').trim();
  if (v.length > 200) throw new ValidationError('media.caption_too_long');
  return v;
};
const kind = (k: string | undefined): MediaKind => {
  if (k === undefined) return 'DESKTOP';
  if (!(KINDS as readonly string[]).includes(k)) throw new ValidationError('media.kind');
  return k as MediaKind;
};

/** The project showcase: images (public as soon as uploaded, reportable, removable by moderators) and a demo video link. */
export function createProjectMediaService({ uow, clock, storage, images }: Deps) {
  const editable = async (actor: Actor, projectId: string) => {
    const { project, ctx } = await loadProjectForAuthz(uow.read, actor, projectId, clock.now());
    authorize(actor, 'project.edit', ctx, { hideAs: 'not_found', notFoundCode: 'project.not_found' });
    if (project.state !== 'APPROVED') throw new ConflictError('media.project_not_live');
    return project;
  };
  return {
    async listForOwner(actor: Actor, projectId: string) {
      const { ctx } = await loadProjectForAuthz(uow.read, actor, projectId, clock.now());
      authorize(actor, 'project.viewPrivate', ctx, {
        hideAs: 'not_found',
        notFoundCode: 'project.not_found',
      });
      const [media, video] = await Promise.all([
        uow.read.projectMedia.list(projectId),
        uow.read.projectMedia.demoVideo(projectId),
      ]);
      return { media, demoVideoUrl: video, canEdit: can(actor, 'project.edit', ctx), limit: MEDIA_LIMIT };
    },

    /** For the public project page: empty unless the project is public. */
    async listPublic(slug: string) {
      const projectId = await uow.read.publicProjects.idBySlug(slug);
      if (!projectId) return null;
      const [media, video] = await Promise.all([
        uow.read.projectMedia.list(projectId),
        uow.read.projectMedia.demoVideo(projectId),
      ]);
      return { projectId, media, demoVideoUrl: video };
    },

    async add(
      actor: Actor,
      projectId: string,
      input: { data: Uint8Array; kind?: string; caption?: string },
      meta?: RequestMeta,
    ) {
      if (actor.kind !== 'user') throw new UnauthenticatedError();
      if (input.data.byteLength === 0 || input.data.byteLength > MEDIA_MAX_INPUT_BYTES)
        throw new ValidationError('media.size');
      const k = kind(input.kind);
      const c = caption(input.caption);
      await editable(actor, projectId);
      const count = await uow.read.projectMedia.count(projectId);
      if (count >= MEDIA_LIMIT) throw new ConflictError('media.limit');
      let img;
      try {
        img = await images.normalize(input.data);
      } catch {
        throw new ValidationError('media.not_an_image');
      }
      const key = `projects/${projectId}/media/${crypto.randomUUID()}.webp`;
      const thumb = await images.normalize(img.bytes, THUMB);
      await storage.put(key, img.bytes, 'image/webp');
      await storage.put(thumbKey(key), thumb.bytes, 'image/webp');
      try {
        const row = await uow.run(async (r) => {
          const created = await r.projectMedia.create({
            projectId,
            key,
            kind: k,
            caption: c,
            width: img.width,
            height: img.height,
            bytes: img.bytes.byteLength,
            position: count,
            createdById: actor.userId,
          });
          await r.audit.record({
            ...auditActor(actor),
            ...auditMeta(meta),
            action: 'project.media.add',
            targetType: 'project',
            targetId: projectId,
            summary: { mediaId: created.id, kind: k },
          });
          return created;
        });
        return row;
      } catch (e) {
        // no orphaned objects if the row wasn't written
        await Promise.all([key, thumbKey(key)].map((k) => storage.delete(k).catch(() => undefined)));
        throw e;
      }
    },

    async update(
      actor: Actor,
      projectId: string,
      mediaId: string,
      patch: { kind?: string; caption?: string; position?: number },
      meta?: RequestMeta,
    ) {
      await editable(actor, projectId);
      const data = {
        ...(patch.kind !== undefined ? { kind: kind(patch.kind) } : {}),
        ...(patch.caption !== undefined ? { caption: caption(patch.caption) } : {}),
        ...(patch.position !== undefined ? { position: Math.max(0, Math.trunc(patch.position)) } : {}),
      };
      await uow.run(async (r) => {
        if (!(await r.projectMedia.update(mediaId, projectId, data)))
          throw new NotFoundError('media.not_found');
        await r.audit.record({
          ...auditActor(actor),
          ...auditMeta(meta),
          action: 'project.media.update',
          targetType: 'project',
          targetId: projectId,
          summary: { mediaId, fields: Object.keys(data) },
        });
      });
    },

    /** Team members, or moderators acting on a report. */
    async remove(actor: Actor, projectId: string, mediaId: string, meta?: RequestMeta, reason?: string) {
      const { ctx } = await loadProjectForAuthz(uow.read, actor, projectId, clock.now());
      const asModerator = !can(actor, 'project.edit', ctx);
      if (asModerator)
        authorize(actor, 'project.moderate', ctx, { hideAs: 'not_found', notFoundCode: 'media.not_found' });
      const m = await uow.read.projectMedia.find(mediaId);
      if (!m || m.projectId !== projectId) throw new NotFoundError('media.not_found');
      await uow.run(async (r) => {
        await r.projectMedia.delete(mediaId);
        await r.audit.record({
          ...auditActor(actor),
          ...auditMeta(meta),
          action: asModerator ? 'project.media.moderate_remove' : 'project.media.remove',
          targetType: 'project',
          targetId: projectId,
          summary: { mediaId },
          reason,
        });
      });
      // the row is gone; a leftover object is unreachable
      await Promise.all([m.key, thumbKey(m.key)].map((k) => storage.delete(k).catch(() => undefined)));
    },

    async setDemoVideo(actor: Actor, projectId: string, url: string | null, meta?: RequestMeta) {
      let clean: string | null = null;
      if (url?.trim()) {
        let u: URL;
        try {
          u = new URL(url.trim());
        } catch {
          throw new ValidationError('media.video_url');
        }
        if (u.protocol !== 'https:' || !VIDEO_HOSTS.includes(u.hostname))
          throw new ValidationError('media.video_url');
        clean = u.toString();
      }
      await editable(actor, projectId);
      await uow.run(async (r) => {
        await r.projectMedia.setDemoVideo(projectId, clean);
        await r.audit.record({
          ...auditActor(actor),
          ...auditMeta(meta),
          action: 'project.media.video',
          targetType: 'project',
          targetId: projectId,
          summary: { set: !!clean },
        });
      });
      return { demoVideoUrl: clean };
    },

    /** Storage key for the team's own preview (project members and scoped admins). */
    async ownerKey(actor: Actor, projectId: string, mediaId: string) {
      const { ctx } = await loadProjectForAuthz(uow.read, actor, projectId, clock.now());
      authorize(actor, 'project.viewPrivate', ctx, { hideAs: 'not_found', notFoundCode: 'media.not_found' });
      const m = await uow.read.projectMedia.find(mediaId);
      return m && m.projectId === projectId ? m.key : null;
    },

    /** Storage key for the public image route; null unless the project is public. */
    /** The object to serve for a public image; `thumb` falls back to the full image for uploads made before thumbnails. */
    async servingKey(mediaId: string, size?: 'thumb') {
      const key = (await uow.read.projectMedia.findForServing(mediaId))?.key;
      if (!key || size !== 'thumb') return key ?? null;
      return (await storage.head(thumbKey(key))) ? thumbKey(key) : key;
    },
  };
}
