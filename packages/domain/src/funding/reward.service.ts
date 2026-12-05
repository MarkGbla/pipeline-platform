import type { Repositories, UnitOfWork } from '@pipeline/db';
import { authorize } from '../authz/guard';
import type { Clock } from '../ports/clock';
import { loadProjectForAuthz } from '../projects/project.service';
import type { Actor } from '../shared/actor';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  PreconditionFailedError,
  UnauthenticatedError,
  ValidationError,
} from '../shared/errors';
import { money } from '../shared/money';
import { auditActor, auditMeta, type RequestMeta } from '../shared/request-meta';
import { fundingSides } from './funding.service';

export const REWARD_LABEL = 'Funding commitment, not a payment.';
type Source = 'AGREEMENT_RESERVE' | 'OWNER_SPONSORED';

/**
 * Sponsorship flag and reward commitments (P3.5). Every check of a budget runs under the project row lock, so
 * concurrent commitments can't exceed it and a task never holds two live commitments.
 */
export function createRewardService({ uow, clock }: { uow: UnitOfWork; clock: Clock }) {
  const userId = (actor: Actor) => {
    if (actor.kind !== 'user') throw new UnauthenticatedError();
    return actor.userId;
  };
  const audit = (
    r: Repositories,
    actor: Actor,
    action: string,
    type: string,
    id: string,
    meta?: RequestMeta,
    summary?: object,
    reason?: string,
  ) =>
    r.audit.record({
      ...auditActor(actor),
      ...auditMeta(meta),
      action,
      targetType: type,
      targetId: id,
      summary,
      reason,
    });
  const manage = async (r: Repositories, actor: Actor, projectId: string) => {
    const { ctx } = await loadProjectForAuthz(r, actor, projectId, clock.now());
    authorize(actor, 'task.manage', ctx, { hideAs: 'not_found', notFoundCode: 'project.not_found' });
  };
  const view = (c: NonNullable<Awaited<ReturnType<Repositories['rewards']['find']>>>) => ({
    ...c,
    amountMinor: c.amountMinor.toString(),
    label: REWARD_LABEL,
  });

  return {
    /** Admin + step-up, audited with a reason. Default off. */
    async setSponsorship(
      actor: Actor,
      projectId: string,
      enabled: boolean,
      reason: string,
      meta?: RequestMeta,
    ) {
      authorize(actor, 'project.sponsorship', { now: clock.now() });
      if (reason.trim().length < 10) throw new ValidationError('sponsorship.reason_required');
      return uow.run(async (r) => {
        await r.projects.lock(projectId);
        if (!(await r.projects.findById(projectId))) throw new NotFoundError('project.not_found');
        await r.rewards.setSponsorship(projectId, { sponsorshipEnabled: enabled });
        await audit(
          r,
          actor,
          `project.sponsorship.${enabled ? 'enable' : 'disable'}`,
          'project',
          projectId,
          meta,
          undefined,
          reason.trim(),
        );
        return { enabled };
      });
    },

    /** The owner's own budget for sponsored rewards; only while sponsorship is enabled, never below what's committed. */
    async setSponsorBudget(
      actor: Actor,
      projectId: string,
      input: { currency: string; amountMinor: string },
      meta?: RequestMeta,
    ) {
      const budget = money(input.amountMinor, input.currency);
      return uow.run(async (r) => {
        await r.projects.lock(projectId);
        const { ctx, project } = await loadProjectForAuthz(r, actor, projectId, clock.now());
        authorize(actor, 'project.edit', ctx, { hideAs: 'not_found', notFoundCode: 'project.not_found' });
        if (
          !project.members.some(
            (m) => actor.kind === 'user' && m.userId === actor.userId && m.role === 'OWNER',
          )
        )
          throw new ForbiddenError('sponsorship.owner_only');
        const s = await r.rewards.sponsorship(projectId);
        if (!s?.sponsorshipEnabled) throw new PreconditionFailedError('sponsorship.disabled');
        const used = await r.rewards.committedAgainst({ projectId, source: 'OWNER_SPONSORED' });
        if (s.sponsorshipCurrency && s.sponsorshipCurrency !== budget.currency && used > 0n)
          throw new ValidationError('money.currency_mismatch');
        if (budget.amountMinor < used) throw new ValidationError('reward.budget_below_committed');
        await r.rewards.setSponsorship(projectId, {
          sponsorshipBudgetMinor: budget.amountMinor,
          sponsorshipCurrency: budget.currency,
        });
        await audit(r, actor, 'project.sponsorship.budget', 'project', projectId, meta, {
          amountMinor: budget.amountMinor.toString(),
          currency: budget.currency,
        });
        return { amountMinor: budget.amountMinor.toString(), currency: budget.currency };
      });
    },

    async overview(actor: Actor, projectId: string) {
      const { ctx } = await loadProjectForAuthz(uow.read, actor, projectId, clock.now());
      authorize(actor, 'project.viewPrivate', ctx, {
        hideAs: 'not_found',
        notFoundCode: 'project.not_found',
      });
      const [s, list, sponsoredUsed] = await Promise.all([
        uow.read.rewards.sponsorship(projectId),
        uow.read.rewards.forProject(projectId),
        uow.read.rewards.committedAgainst({ projectId, source: 'OWNER_SPONSORED' }),
      ]);
      return {
        sponsorship: {
          enabled: !!s?.sponsorshipEnabled,
          budgetMinor: s?.sponsorshipBudgetMinor?.toString() ?? null,
          currency: s?.sponsorshipCurrency ?? null,
          committedMinor: sponsoredUsed.toString(),
        },
        commitments: list.map(view),
      };
    },

    /** Propose a reward for a task. Budget and one-per-task invariants are checked under the project lock. */
    async propose(
      actor: Actor,
      taskId: string,
      input: {
        source: Source;
        amountMinor: string;
        currency: string;
        milestoneId?: string;
        contributorUserId?: string;
      },
      meta?: RequestMeta,
    ) {
      const uid = userId(actor);
      return uow.run(async (r) => {
        const task = await r.tasks.find(taskId);
        if (!task) throw new NotFoundError('task.not_found');
        await r.projects.lock(task.projectId);
        await manage(r, actor, task.projectId);
        if (task.state === 'CLOSED' || task.state === 'ACCEPTED')
          throw new ConflictError('reward.task_closed');
        const amount = money(input.amountMinor, input.currency);
        if (amount.amountMinor <= 0n) throw new ValidationError('funding.total_positive');
        if (await r.rewards.liveForTask(taskId)) throw new ConflictError('reward.task_has_commitment');

        if (input.source === 'OWNER_SPONSORED') {
          const s = await r.rewards.sponsorship(task.projectId);
          if (!s?.sponsorshipEnabled) throw new ForbiddenError('sponsorship.disabled');
          if (!s.sponsorshipBudgetMinor || s.sponsorshipCurrency !== amount.currency)
            throw new PreconditionFailedError('reward.no_budget');
          const used = await r.rewards.committedAgainst({
            projectId: task.projectId,
            source: 'OWNER_SPONSORED',
          });
          if (used + amount.amountMinor > s.sponsorshipBudgetMinor)
            throw new ValidationError('reward.over_budget');
        } else {
          if (!input.milestoneId) throw new ValidationError('reward.milestone_required');
          const m = await r.milestones.find(input.milestoneId);
          const p = m && (await r.funding.find(m.proposalId));
          if (!m || m.removedAt || !p || p.projectId !== task.projectId || p.state !== 'ACTIVE')
            throw new NotFoundError('milestone.not_found');
          if (m.currency !== amount.currency) throw new ValidationError('money.currency_mismatch');
          const used = await r.rewards.committedAgainst({ milestoneId: m.id });
          if (used + amount.amountMinor > m.allocationMinor) throw new ValidationError('reward.over_budget');
        }
        const c = await r.rewards.create({
          projectId: task.projectId,
          taskId,
          contributorUserId: input.contributorUserId,
          amountMinor: amount.amountMinor,
          currency: amount.currency,
          source: input.source,
          milestoneId: input.source === 'AGREEMENT_RESERVE' ? input.milestoneId : undefined,
          createdById: uid,
        });
        await audit(r, actor, 'reward.propose', 'task', taskId, meta, {
          commitmentId: c.id,
          source: input.source,
          amountMinor: amount.amountMinor.toString(),
        });
        return { id: c.id, label: REWARD_LABEL };
      });
    },

    /** PROPOSED → COMMITTED. Owner-sponsored: the project owner. From an agreement reserve: the funder's approver. */
    async commit(actor: Actor, id: string, meta?: RequestMeta) {
      const uid = userId(actor);
      return uow.run(async (r) => {
        const c = await r.rewards.find(id);
        if (!c) throw new NotFoundError('reward.not_found');
        await r.projects.lock(c.projectId);
        if (c.source === 'OWNER_SPONSORED') {
          const p = await r.projects.findById(c.projectId);
          if (!p?.members.some((m) => m.userId === uid && m.role === 'OWNER'))
            throw new ForbiddenError('reward.owner_only');
          // The flag may have been switched off since the proposal.
          if (!(await r.rewards.sponsorship(c.projectId))?.sponsorshipEnabled)
            throw new ForbiddenError('sponsorship.disabled');
        } else {
          const m = await r.milestones.find(c.milestoneId!);
          const p = m && (await r.funding.find(m.proposalId));
          if (!p || !fundingSides(p, uid).funderApprover) throw new ForbiddenError('reward.funder_only');
        }
        if (!(await r.rewards.setState(id, 'PROPOSED', { state: 'COMMITTED', decidedById: uid })))
          throw new ConflictError('reward.changed');
        await audit(r, actor, 'reward.commit', 'reward_commitment', id, meta);
        return { state: 'COMMITTED' as const, label: REWARD_LABEL };
      });
    },

    /** Someone paid outside Pipeline; record it (project owner or maintainer, with a reference). */
    async recordExternal(actor: Actor, id: string, note: string, meta?: RequestMeta) {
      const uid = userId(actor);
      if (!note.trim()) throw new ValidationError('reward.note_required');
      return uow.run(async (r) => {
        const c = await r.rewards.find(id);
        if (!c) throw new NotFoundError('reward.not_found');
        await manage(r, actor, c.projectId);
        if (
          !(await r.rewards.setState(id, 'COMMITTED', {
            state: 'EXTERNALLY_RECORDED',
            decidedById: uid,
            note: note.trim(),
          }))
        )
          throw new ConflictError('reward.changed');
        await audit(
          r,
          actor,
          'reward.external_record',
          'reward_commitment',
          id,
          meta,
          undefined,
          note.trim(),
        );
        return { state: 'EXTERNALLY_RECORDED' as const };
      });
    },

    async cancel(actor: Actor, id: string, reason: string, meta?: RequestMeta) {
      const uid = userId(actor);
      if (reason.trim().length < 10) throw new ValidationError('reward.reason_required');
      return uow.run(async (r) => {
        const c = await r.rewards.find(id);
        if (!c) throw new NotFoundError('reward.not_found');
        await r.projects.lock(c.projectId);
        await manage(r, actor, c.projectId);
        const from = c.state;
        if (from !== 'PROPOSED' && from !== 'COMMITTED') throw new ConflictError('reward.not_cancellable');
        if (
          !(await r.rewards.setState(id, from, { state: 'CANCELLED', decidedById: uid, note: reason.trim() }))
        )
          throw new ConflictError('reward.changed');
        await audit(r, actor, 'reward.cancel', 'reward_commitment', id, meta, undefined, reason.trim());
        return { state: 'CANCELLED' as const };
      });
    },
  };
}
export type RewardService = ReturnType<typeof createRewardService>;
