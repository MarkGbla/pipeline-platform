import type { UnitOfWork } from '@pipeline/db';
import { authorize } from '../authz/guard';
import type { Clock } from '../ports/clock';
import type { Actor } from '../shared/actor';

/**
 * The admin dashboard: what waits for a decision, how live projects score on the DPG Standard, and recent audited
 * activity. Every figure is a count from the database; nothing is estimated. Funding is agreed commitments, not
 * money paid out.
 */
export function createAdminOverviewService({ uow, clock }: { uow: UnitOfWork; clock: Clock }) {
  return {
    async overview(actor: Actor) {
      const now = clock.now();
      authorize(actor, 'admin.audit.view', { now });
      const [snap, queue, recent] = await Promise.all([
        uow.read.adminOverview.snapshot(now),
        uow.read.adminOverview.queue(6),
        uow.read.audit.list({ limit: 8 }),
      ]);
      const names = await uow.read.adminOverview.names(
        [...new Set(recent.flatMap((r) => (r.actorUserId ? [r.actorUserId] : [])))],
        [...new Set(recent.filter((r) => r.targetType === 'project').map((r) => r.targetId))],
      );
      // Projects by DPG indicators met (0..9): the shape of the live catalogue.
      const byMet = Array.from(
        { length: 10 },
        (_, met) => snap.readiness.filter((r) => r.metCount === met).length,
      );
      const scored = snap.readiness.length;
      return {
        stats: {
          inReview: snap.inReview,
          submittedThisWeek: snap.submittedThisWeek,
          live: snap.live,
          approvedThisMonth: snap.approvedThisMonth,
          contributors: snap.contributors,
          contributorsThisMonth: snap.contributorsThisMonth,
          activeContributors: snap.activeContributors,
          committed: snap.committed,
          inDiscussion: snap.inDiscussion,
        },
        readiness: {
          scored,
          ready: byMet[9]!,
          average: scored ? Math.round(snap.readiness.reduce((a, r) => a + r.readiness, 0) / scored) : null,
          byMet,
        },
        attention: snap.attention,
        queue: queue.map((p) => ({
          id: p.id,
          name: p.name,
          org: p.ownerOrg?.name ?? null,
          state: p.state,
          submittedAt: p.submittedAt,
          harm: p.screeningReports[0]?.harmConcern ?? false,
        })),
        recent: recent.map((r) => ({
          id: r.id,
          action: r.action,
          actor: r.actorUserId
            ? (names.users.get(r.actorUserId) ?? null)
            : r.actorKind === 'AGENT'
              ? (r.agentName ?? 'agent')
              : null,
          actorKind: r.actorKind,
          target: r.targetType === 'project' ? (names.projects.get(r.targetId) ?? null) : null,
          targetType: r.targetType,
          targetId: r.targetId,
          createdAt: r.createdAt,
        })),
      };
    },
  };
}
export type AdminOverviewService = ReturnType<typeof createAdminOverviewService>;
