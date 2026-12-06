import type { UnitOfWork } from '@pipeline/db';
import { can } from '../authz/resolve';
import type { Clock } from '../ports/clock';
import { loadProjectForAuthz } from '../projects/project.service';
import type { Actor } from '../shared/actor';
import { ForbiddenError, NotFoundError, UnauthenticatedError, ValidationError } from '../shared/errors';
import { enforceLimit } from '../shared/rate-limit';
import { auditActor, auditMeta, type RequestMeta } from '../shared/request-meta';

export const UPDATE_TITLE_MAX = 120;
export const UPDATE_BODY_MAX = 2000;

// Only the daily limit has its own message: the form already enforces the lengths and only shows to the team, so the
// other codes are reached only from a stale page and fall back to the generic error (every page ships these messages).
/**
 * Owner-written updates on a public project page (PRD v2: manual updates, ranked below GitHub activity). Only the
 * project's team (owners, maintainers, admins with a live grant) posts or removes them; they speak for the project.
 */
export function createProjectUpdateService({ uow, clock }: { uow: UnitOfWork; clock: Clock }) {
  const isTeam = async (actor: Actor, projectId: string) => {
    if (actor.kind !== 'user') return false;
    const { ctx } = await loadProjectForAuthz(uow.read, actor, projectId, clock.now());
    return can(actor, 'project.edit', ctx);
  };
  const projectId = async (slug: string) => {
    const id = await uow.read.publicProjects.idBySlug(slug);
    if (!id) throw new NotFoundError('project.not_found');
    return id;
  };

  return {
    /**
     * A public project's updates, and whether this viewer may post and remove them. The team also gets the project
     * id, for the link to its workspace tab.
     */
    async list(slug: string, actor: Actor) {
      const id = await projectId(slug);
      const [updates, team] = await Promise.all([uow.read.projectUpdates.list(id), isTeam(actor, id)]);
      return { updates, canPost: team, projectId: team ? id : null };
    },

    async post(actor: Actor, slug: string, input: { title: string; body: string }, meta?: RequestMeta) {
      if (actor.kind !== 'user') throw new UnauthenticatedError();
      const title = input.title.trim();
      const body = input.body.trim();
      if (title.length < 3 || title.length > UPDATE_TITLE_MAX)
        throw new ValidationError('update.title_length');
      if (body.length < 2 || body.length > UPDATE_BODY_MAX) throw new ValidationError('update.body_length');
      const id = await projectId(slug);
      if (!(await isTeam(actor, id))) throw new ForbiddenError('update.not_team');
      return uow.run(async (r) => {
        await enforceLimit(r, 'projectUpdate', id, clock.now());
        const u = await r.projectUpdates.create({ projectId: id, authorUserId: actor.userId, title, body });
        await r.audit.record({
          ...auditActor(actor),
          ...auditMeta(meta),
          action: 'project_update.create',
          targetType: 'project',
          targetId: id,
        });
        return u;
      });
    },

    async remove(actor: Actor, updateId: string, meta?: RequestMeta) {
      if (actor.kind !== 'user') throw new UnauthenticatedError();
      const u = await uow.read.projectUpdates.findById(updateId);
      if (!u || u.removedAt) throw new NotFoundError('update.not_found');
      if (!(await isTeam(actor, u.projectId))) throw new ForbiddenError('update.not_team');
      return uow.run(async (r) => {
        await r.projectUpdates.remove(updateId, clock.now());
        await r.audit.record({
          ...auditActor(actor),
          ...auditMeta(meta),
          action: 'project_update.remove',
          targetType: 'project_update',
          targetId: updateId,
        });
        return { removed: true };
      });
    },
  };
}
export type ProjectUpdateService = ReturnType<typeof createProjectUpdateService>;
