import type { Repositories, UnitOfWork } from '@pipeline/db';
import type { EvidenceReview, EvidenceReviewer } from '../ports/funding-advisor';
import type { Actor } from '../shared/actor';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthenticatedError,
  ValidationError,
} from '../shared/errors';
import { money } from '../shared/money';
import { auditActor, auditMeta, type RequestMeta } from '../shared/request-meta';
import { assertTransition } from '../shared/state-machine';
import { FUNDING_UPDATED, fundingSides } from './funding.service';
import { milestoneStateMachine, type MilestoneState } from './milestone-state';

export const MILESTONE_EVIDENCE_SUBMITTED = 'milestone.evidence_submitted';
export const MILESTONE_APPROVED = 'milestone.approved';

/**
 * Milestones (P3.4): the project team works and submits evidence; the Funding Agent writes a recommendation;
 * a human funder reviewer decides. External payments are recorded by the funder and confirmed or disputed by
 * the project owner. No payment code exists anywhere in Pipeline.
 */
export function createMilestoneService({ uow, reviewer }: { uow: UnitOfWork; reviewer?: EvidenceReviewer }) {
  const userId = (actor: Actor) => {
    if (actor.kind !== 'user') throw new UnauthenticatedError();
    return actor.userId;
  };
  const audit = (
    r: Repositories,
    actor: Actor,
    action: string,
    id: string,
    meta?: RequestMeta,
    summary?: object,
    reason?: string,
  ) =>
    r.audit.record({
      ...auditActor(actor),
      ...auditMeta(meta),
      action,
      targetType: 'milestone',
      targetId: id,
      summary,
      reason,
    });
  /** The milestone, its proposal, and the user's sides on it. */
  async function load(
    r: Pick<Repositories, 'milestones' | 'funding'>,
    id: string,
    uid: string,
    opts: { payments?: boolean } = {},
  ) {
    const m = await r.milestones.find(id);
    const p = m && !m.removedAt ? await r.funding.find(m.proposalId) : null;
    if (!m || !p) throw new NotFoundError('milestone.not_found');
    const sides = fundingSides(p, uid);
    // Payments are often recorded after the last approval, so they stay open on completed agreements.
    if (p.state !== 'ACTIVE' && !(opts.payments && p.state === 'COMPLETED'))
      throw new ConflictError('milestone.agreement_not_active');
    return { m, p, sides };
  }
  const move = async (r: Repositories, id: string, from: MilestoneState, to: MilestoneState) => {
    assertTransition(milestoneStateMachine, from, to);
    if (!(await r.milestones.setState(id, from, to))) throw new ConflictError('milestone.changed');
  };
  const notify = (r: Repositories, proposalId: string, kind: string, by: 'FUNDER' | 'OWNER', key: string) =>
    r.outbox.add({
      type: FUNDING_UPDATED,
      aggregateId: proposalId,
      dedupeKey: `${FUNDING_UPDATED}:${key}`,
      payload: { kind, by },
    });
  const view = (m: NonNullable<Awaited<ReturnType<Repositories['milestones']['find']>>>) => ({
    ...m,
    allocationMinor: m.allocationMinor.toString(),
    disbursements: m.disbursements.map((d) => ({ ...d, amountMinor: d.amountMinor.toString() })),
  });

  return {
    async list(actor: Actor, proposalId: string) {
      const uid = userId(actor);
      const p = await uow.read.funding.find(proposalId);
      if (!p) throw new NotFoundError('funding.not_found');
      fundingSides(p, uid);
      return (await uow.read.milestones.forProposal(proposalId)).map(view);
    },

    async start(actor: Actor, id: string, meta?: RequestMeta) {
      const uid = userId(actor);
      return uow.run(async (r) => {
        await r.milestones.lock(id);
        const { m, sides } = await load(r, id, uid);
        if (!sides.owner) throw new ForbiddenError('milestone.owner_side_only');
        await move(r, id, m.state, 'IN_PROGRESS');
        await audit(r, actor, 'milestone.start', id, meta);
        return { state: 'IN_PROGRESS' as const };
      });
    },

    async submitEvidence(
      actor: Actor,
      id: string,
      input: { note: string; links: string[]; contributionIds: string[] },
      meta?: RequestMeta,
    ) {
      const uid = userId(actor);
      if (!input.note.trim() || (!input.links.length && !input.contributionIds.length))
        throw new ValidationError('milestone.evidence_required');
      return uow.run(async (r) => {
        await r.milestones.lock(id);
        const { m, p, sides } = await load(r, id, uid);
        if (!sides.owner) throw new ForbiddenError('milestone.owner_side_only');
        // Only verified contributions of this project count as evidence.
        for (const cid of input.contributionIds) {
          const c = await r.contributors.findContribution(cid);
          if (!c || c.projectId !== p.projectId || c.status !== 'VERIFIED')
            throw new ValidationError('milestone.bad_contribution', { id: cid });
        }
        await move(r, id, m.state, 'EVIDENCE_SUBMITTED');
        const e = await r.milestones.addEvidence({
          milestoneId: id,
          submittedById: uid,
          note: input.note.trim().slice(0, 8000),
          links: input.links,
          contributionIds: input.contributionIds,
        });
        await r.outbox.add({
          type: MILESTONE_EVIDENCE_SUBMITTED,
          aggregateId: e.id,
          dedupeKey: `${MILESTONE_EVIDENCE_SUBMITTED}:${e.id}`,
        });
        await notify(r, p.id, 'evidence submitted', 'OWNER', `evidence:${e.id}`);
        await audit(r, actor, 'milestone.evidence_submit', id, meta, { evidenceId: e.id });
        return { evidenceId: e.id };
      });
    },

    /** Worker: attach the Funding Agent's recommendation (if any) and open the review. */
    async processEvidence(evidenceId: string, opts: { correlationId?: string } = {}) {
      const e = await uow.read.milestones.findEvidence(evidenceId);
      if (!e || e.milestone.state !== 'EVIDENCE_SUBMITTED') return 'skipped';
      let review: EvidenceReview | null = null;
      if (reviewer) {
        const p = await uow.read.funding.find(e.milestone.proposalId);
        const contributions = (
          await Promise.all(e.contributionIds.map((id) => uow.read.contributors.findContribution(id)))
        ).flatMap((c) => (c ? [{ title: c.title, type: c.type }] : []));
        review = await reviewer
          .reviewEvidence(
            {
              projectId: p!.projectId,
              milestone: {
                title: e.milestone.title,
                deliverables: e.milestone.deliverables,
                acceptanceCriteria: e.milestone.acceptanceCriteria,
              },
              evidence: { note: e.note, links: e.links, contributions },
            },
            opts,
          )
          .catch(() => null); // no recommendation is fine: the human reviews either way
      }
      await uow.run(async (r) => {
        if (review) await r.milestones.setAiReview(evidenceId, review);
        await r.milestones.setState(e.milestoneId, 'EVIDENCE_SUBMITTED', 'UNDER_REVIEW');
      });
      return review ? 'reviewed' : 'opened';
    },

    /** A human on the funder side (owner or funding approver) decides. */
    async review(
      actor: Actor,
      id: string,
      input: { decision: 'APPROVED' | 'CHANGES_REQUESTED'; rationale: string },
      meta?: RequestMeta,
    ) {
      const uid = userId(actor);
      const rationale = input.rationale.trim();
      if (rationale.length < 10) throw new ValidationError('milestone.rationale_required');
      return uow.run(async (r) => {
        await r.milestones.lock(id);
        const { m, p, sides } = await load(r, id, uid);
        if (!sides.funderApprover) throw new ForbiddenError('milestone.funder_reviewer_only');
        await move(r, id, m.state, input.decision);
        const latest = m.evidence[0];
        await r.milestones.addReview({
          milestoneId: id,
          evidenceId: latest?.id,
          reviewerId: uid,
          decision: input.decision,
          rationale,
          aiShown: !!latest?.aiReview,
        });
        await notify(
          r,
          p.id,
          input.decision === 'APPROVED' ? 'milestone approved' : 'changes requested on a milestone',
          'FUNDER',
          `review:${id}:${m.revision}`,
        );
        if (input.decision === 'APPROVED') {
          await r.outbox.add({
            type: MILESTONE_APPROVED,
            aggregateId: id,
            dedupeKey: `${MILESTONE_APPROVED}:${id}`,
            payload: { projectId: p.projectId, ruleIds: m.ruleIds },
          });
          // Every milestone approved → the agreement is complete.
          const all = await r.milestones.forProposal(p.id);
          if (all.every((x) => (x.id === id ? true : x.state === 'APPROVED')))
            if (!(await r.funding.update(p.id, p.revision, { state: 'COMPLETED' })))
              throw new ConflictError('funding.changed');
        }
        await audit(r, actor, `milestone.${input.decision.toLowerCase()}`, id, meta, undefined, rationale);
        return { state: input.decision };
      });
    },

    /** The funder records a payment made outside Pipeline. Total recorded can't exceed the allocation. */
    async recordDisbursement(
      actor: Actor,
      id: string,
      input: { amountMinor: string; paidOn: Date; reference: string },
      meta?: RequestMeta,
    ) {
      const uid = userId(actor);
      return uow.run(async (r) => {
        await r.milestones.lock(id);
        const { m, p, sides } = await load(r, id, uid, { payments: true });
        if (!sides.funder) throw new ForbiddenError('milestone.funder_only');
        const amount = money(input.amountMinor, m.currency);
        if (amount.amountMinor <= 0n) throw new ValidationError('funding.total_positive');
        const recorded = m.disbursements
          .filter((d) => d.state !== 'DISPUTED')
          .reduce((a, d) => a + d.amountMinor, 0n);
        if (recorded + amount.amountMinor > m.allocationMinor)
          throw new ValidationError('milestone.over_allocation');
        const d = await r.milestones.addDisbursement({
          milestoneId: id,
          amountMinor: amount.amountMinor,
          currency: m.currency,
          paidOn: input.paidOn,
          reference: input.reference.trim().slice(0, 300),
          recordedById: uid,
        });
        await r.milestones.setPaymentStatus(id, 'RECORDED');
        await notify(r, p.id, 'external payment recorded: please confirm', 'FUNDER', `disbursement:${d.id}`);
        await audit(r, actor, 'milestone.disbursement_record', id, meta, {
          disbursementId: d.id,
          amountMinor: amount.amountMinor.toString(),
        });
        return { id: d.id };
      });
    },

    /** The project owner confirms receipt or disputes it. */
    async respondDisbursement(
      actor: Actor,
      disbursementId: string,
      input: { confirm: boolean; note?: string },
      meta?: RequestMeta,
    ) {
      const uid = userId(actor);
      return uow.run(async (r) => {
        const d = await r.milestones.findDisbursement(disbursementId);
        if (!d) throw new NotFoundError('disbursement.not_found');
        const { p, sides } = await load(r, d.milestoneId, uid, { payments: true });
        if (!sides.ownerApprover) throw new ForbiddenError('milestone.owner_only');
        if (!input.confirm && !input.note?.trim()) throw new ValidationError('disbursement.note_required');
        const state = input.confirm ? 'CONFIRMED_BY_RECIPIENT' : 'DISPUTED';
        if (
          !(await r.milestones.respondDisbursement(disbursementId, {
            state,
            respondedById: uid,
            responseNote: input.note?.trim(),
          }))
        )
          throw new ConflictError('disbursement.already_answered');
        await r.milestones.setPaymentStatus(d.milestoneId, state);
        await notify(
          r,
          p.id,
          input.confirm ? 'payment confirmed' : 'payment disputed',
          'OWNER',
          `disbursement:${disbursementId}:${state}`,
        );
        await audit(
          r,
          actor,
          `milestone.disbursement_${input.confirm ? 'confirm' : 'dispute'}`,
          d.milestoneId,
          meta,
          { disbursementId },
          input.note,
        );
        return { state };
      });
    },

    /** Public profile: only milestones both parties marked shareable; titles and states, never amounts or terms. */
    async publicMilestones(slug: string) {
      const projectId = await uow.read.publicProjects.idBySlug(slug);
      return projectId ? uow.read.milestones.publicForProject(projectId) : [];
    },
  };
}
export type MilestoneService = ReturnType<typeof createMilestoneService>;
