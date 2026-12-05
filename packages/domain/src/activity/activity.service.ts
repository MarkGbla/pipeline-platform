import type { UnitOfWork } from '@pipeline/db';
import { authorize } from '../authz/guard';
import type { Clock } from '../ports/clock';
import { loadProjectForAuthz } from '../projects/project.service';
import type { Actor } from '../shared/actor';
import { NotFoundError } from '../shared/errors';

/** Disclosed on every page that shows the count. */
export const ACTIVE_WINDOW_DAYS = 90;

type Item = {
  id: string;
  at: Date;
  kind: 'task' | 'assessment' | 'contribution';
  text: string;
  detail?: string;
  who?: string | null;
};
const byDate = (a: Item, b: Item) => b.at.getTime() - a.at.getTime();

/** Activity feeds and active-contributor counts (P2.10), derived from existing records. */
export function createActivityService({ uow, clock }: { uow: UnitOfWork; clock: Clock }) {
  const since = () => new Date(clock.now().getTime() - ACTIVE_WINDOW_DAYS * 86400_000);

  /** Handles only for people who opted in to public attribution and aren't hidden by moderation. */
  async function publicHandles(userIds: string[]) {
    const out = new Map<string, string>();
    for (const id of new Set(userIds)) {
      const p = await uow.read.contributors.findProfile(id);
      if (p?.publicAttribution && !p.hiddenAt) out.set(id, p.handle);
    }
    return out;
  }

  return {
    /** Team view: every task event, assessment and verified contribution. */
    async projectFeed(actor: Actor, projectId: string) {
      const { ctx } = await loadProjectForAuthz(uow.read, actor, projectId, clock.now());
      authorize(actor, 'project.viewPrivate', ctx, {
        hideAs: 'not_found',
        notFoundCode: 'project.not_found',
      });
      const [events, runs, contributions, active] = await Promise.all([
        uow.read.activity.taskEvents(projectId),
        uow.read.activity.completedRuns(projectId),
        uow.read.activity.contributions(projectId),
        uow.read.activity.activeContributors(projectId, since()),
      ]);
      const people = await uow.read.contributors.handles(
        [...events.map((e) => e.actorUserId), ...contributions.map((c) => c.contributorUserId)].filter(
          (x): x is string => !!x,
        ),
      );
      const who = (id: string | null) =>
        id ? (people.get(id)?.handle ?? people.get(id)?.name ?? null) : null;
      const items: Item[] = [
        ...events.map((e) => ({
          id: e.id,
          at: e.createdAt,
          kind: 'task' as const,
          text: e.task.title,
          detail: e.toState ?? e.kind,
          who: who(e.actorUserId),
        })),
        ...runs.map((r) => ({
          id: r.id,
          at: r.completedAt!,
          kind: 'assessment' as const,
          text: `${r.readiness}%`,
          detail: r.targetRules.length ? 'targeted' : 'full',
        })),
        ...contributions.map((c) => ({
          id: c.id,
          at: c.verifiedAt,
          kind: 'contribution' as const,
          text: c.title,
          detail: c.type,
          who: who(c.contributorUserId) ?? c.githubLogin,
        })),
      ];
      return {
        items: items.sort(byDate).slice(0, 50),
        activeContributors: active,
        windowDays: ACTIVE_WINDOW_DAYS,
      };
    },

    /** Public view of an accepted project: accepted tasks, assessments, verified contributions (opt-in names). */
    async publicFeed(slug: string) {
      const projectId = await uow.read.publicProjects.idBySlug(slug);
      if (!projectId) throw new NotFoundError('project.not_found');
      const [events, runs, contributions, active] = await Promise.all([
        uow.read.activity.taskEvents(projectId, { acceptedOnly: true, take: 20 }),
        uow.read.activity.completedRuns(projectId, 5),
        uow.read.activity.contributions(projectId, 20),
        uow.read.activity.activeContributors(projectId, since()),
      ]);
      const names = await publicHandles(
        contributions
          .filter((c) => c.publicAttribution && c.contributorUserId)
          .map((c) => c.contributorUserId!),
      );
      const items: Item[] = [
        ...events.map((e) => ({
          id: e.id,
          at: e.createdAt,
          kind: 'task' as const,
          text: e.task.title,
          detail: 'ACCEPTED',
        })),
        ...runs.map((r) => ({
          id: r.id,
          at: r.completedAt!,
          kind: 'assessment' as const,
          text: `${r.readiness}%`,
        })),
        ...contributions.map((c) => ({
          id: c.id,
          at: c.verifiedAt,
          kind: 'contribution' as const,
          text: c.title,
          detail: c.type,
          who: c.publicAttribution && c.contributorUserId ? (names.get(c.contributorUserId) ?? null) : null,
        })),
      ];
      return {
        items: items.sort(byDate).slice(0, 20),
        activeContributors: active,
        windowDays: ACTIVE_WINDOW_DAYS,
      };
    },
  };
}
export type ActivityService = ReturnType<typeof createActivityService>;
