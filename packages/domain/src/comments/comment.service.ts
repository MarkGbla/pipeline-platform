import type { UnitOfWork } from '@pipeline/db';
import { can } from '../authz/resolve';
import { publicAvatar } from '../identity/avatar.service';
import type { Clock } from '../ports/clock';
import { loadProjectForAuthz } from '../projects/project.service';
import type { Actor } from '../shared/actor';
import { ForbiddenError, NotFoundError, UnauthenticatedError, ValidationError } from '../shared/errors';
import { enforceLimit } from '../shared/rate-limit';
import { auditActor, auditMeta, type RequestMeta } from '../shared/request-meta';
import { spamSignals } from '../shared/spam';

export const COMMENT_MAX = 2000;

/**
 * Comments and feedback on public project pages (PRD v2 FR 16-18). Commenting needs a public profile, so every
 * comment has a public name to stand behind it and no private detail (like an email) is ever shown. Authors and the
 * project's team can remove comments; anyone signed in can report one to moderators.
 */
export function createCommentService({ uow, clock }: { uow: UnitOfWork; clock: Clock }) {
  /** The project's team (owners, maintainers, admins with a live grant) may remove comments on it. */
  const isTeam = async (actor: Actor, projectId: string) => {
    if (actor.kind !== 'user') return false;
    const { ctx } = await loadProjectForAuthz(uow.read, actor, projectId, clock.now());
    return can(actor, 'project.edit', ctx);
  };
  /** People who speak for the project in its discussion: its owners and maintainers. */
  const teamIds = async (projectId: string) =>
    new Set(
      ((await uow.read.projects.findById(projectId))?.members ?? [])
        .filter((m) => m.role === 'OWNER' || m.role === 'MAINTAINER')
        .map((m) => m.userId),
    );
  const projectId = async (slug: string) => {
    const id = await uow.read.publicProjects.idBySlug(slug);
    if (!id) throw new NotFoundError('project.not_found');
    return id;
  };

  return {
    /** The discussion on a public project, and what this viewer may do in it. */
    async list(slug: string, actor: Actor) {
      const id = await projectId(slug);
      const me = actor.kind === 'user' ? actor.userId : null;
      const [rows, team, profile, speaksFor] = await Promise.all([
        uow.read.comments.list(id),
        isTeam(actor, id),
        me ? uow.read.contributors.findProfile(me) : null,
        teamIds(id),
      ]);
      return {
        comments: rows.map((c) => {
          const p = c.author.contributorProfile!;
          const name = p.publicFields.includes('name') ? c.author.profile?.displayName?.trim() || null : null;
          return {
            id: c.id,
            body: c.body,
            createdAt: c.createdAt,
            author: {
              handle: p.handle,
              name,
              avatar: publicAvatar(c.author),
              team: speaksFor.has(c.authorUserId),
            },
            mine: c.authorUserId === me,
            canRemove: c.authorUserId === me || team,
          };
        }),
        viewer: !me
          ? ('anonymous' as const)
          : profile && !profile.hiddenAt
            ? ('ready' as const)
            : ('needsProfile' as const),
      };
    },

    async post(actor: Actor, slug: string, input: { body: string }, meta?: RequestMeta) {
      if (actor.kind !== 'user') throw new UnauthenticatedError();
      const body = input.body.trim();
      if (body.length < 2 || body.length > COMMENT_MAX) throw new ValidationError('comment.length');
      if (spamSignals(body).length) throw new ValidationError('comment.looks_like_spam');
      const id = await projectId(slug);
      return uow.run(async (r) => {
        const profile = await r.contributors.findProfile(actor.userId);
        if (!profile || profile.hiddenAt) throw new ValidationError('comment.needs_profile');
        await enforceLimit(r, 'comment', actor.userId, clock.now());
        const c = await r.comments.create({ projectId: id, authorUserId: actor.userId, body });
        await r.audit.record({
          ...auditActor(actor),
          ...auditMeta(meta),
          action: 'comment.create',
          targetType: 'project',
          targetId: id,
        });
        return c;
      });
    },

    async remove(actor: Actor, commentId: string, meta?: RequestMeta) {
      if (actor.kind !== 'user') throw new UnauthenticatedError();
      const c = await uow.read.comments.findById(commentId);
      if (!c || c.removedAt) throw new NotFoundError('comment.not_found');
      const by =
        c.authorUserId === actor.userId ? 'author' : (await isTeam(actor, c.projectId)) ? 'team' : null;
      if (!by) throw new ForbiddenError('comment.not_yours');
      return uow.run(async (r) => {
        await r.comments.remove(commentId, by, clock.now());
        await r.audit.record({
          ...auditActor(actor),
          ...auditMeta(meta),
          action: `comment.remove_by_${by}`,
          targetType: 'comment',
          targetId: commentId,
        });
        return { removed: true };
      });
    },
  };
}
export type CommentService = ReturnType<typeof createCommentService>;
