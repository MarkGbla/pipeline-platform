import { publicAvatar } from '../identity/avatar.service';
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

    /**
     * Who has worked on an accepted project, for the public avatar stack, newest first. Pipeline members appear
     * when they opted in to public attribution (on the work and their profile) and aren't hidden or suspended.
     * Authors of merged PRs whose GitHub account isn't linked to Pipeline appear by their public GitHub identity,
     * since the PR is already public there; once they link an account, their Pipeline settings decide.
     * Everyone else is counted in `others`.
     */
    async publicContributors(slug: string, limit = 8) {
      const projectId = await uow.read.publicProjects.idBySlug(slug);
      if (!projectId) throw new NotFoundError('project.not_found');
      const { rows, users } = await uow.read.activity.contributorPeople(projectId);
      const byId = new Map(users.map((u) => [u.id, u]));
      type Person =
        | { source: 'pipeline'; handle: string; image: string | null; count: number; lastAt: Date }
        | { source: 'github'; login: string; githubId: string; count: number; lastAt: Date };
      const shown = new Map<string, Person>();
      const everyone = new Set<string>();
      for (const r of rows) {
        const key = r.contributorUserId ?? `gh:${r.githubUserId}`;
        everyone.add(key);
        const seen = shown.get(key);
        if (seen) {
          seen.count += 1; // rows are newest first, so lastAt is already the latest
          continue;
        }
        if (!r.publicAttribution) continue;
        if (r.contributorUserId) {
          const u = byId.get(r.contributorUserId);
          const p = u?.contributorProfile;
          if (u && p && p.publicAttribution && !p.hiddenAt && u.status === 'ACTIVE')
            shown.set(key, {
              source: 'pipeline',
              handle: p.handle,
              image: publicAvatar(u),
              count: 1,
              lastAt: r.verifiedAt,
            });
        } else if (r.githubLogin && r.githubUserId != null) {
          shown.set(key, {
            source: 'github',
            login: r.githubLogin,
            githubId: String(r.githubUserId),
            count: 1,
            lastAt: r.verifiedAt,
          });
        }
      }
      const people = [...shown.values()];
      return { people: people.slice(0, limit), others: everyone.size - Math.min(people.length, limit) };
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
