import type { FundingDetail, Repositories, UnitOfWork } from '@pipeline/db';
import { authorize } from '../authz/guard';
import type { OrgRole } from '../authz/resolve';
import type { Clock } from '../ports/clock';
import type { Tokens } from '../ports/security';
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
import { allocate, format, isCurrency, money, sum } from '../shared/money';
import type { FundingAdvisor, FundingContext, MilestoneSuggestion } from '../ports/funding-advisor';
import { CURRENT_STANDARD, type StandardVersion } from '@pipeline/dpg-standard';
import { auditActor, auditMeta, type RequestMeta } from '../shared/request-meta';
import { assertTransition } from '../shared/state-machine';
import { fundingStateMachine, type FundingState } from './state';

export const FUNDING_UPDATED = 'funding.updated';
export const FUNDING_DRAFT_REQUESTED = 'funding.draft_requested';
const PROPOSER_ROLES: readonly OrgRole[] = ['OWNER', 'ADMIN', 'FUNDING_APPROVER'];
const APPROVER_ROLES: readonly OrgRole[] = ['OWNER', 'FUNDING_APPROVER'];
const OPEN: readonly FundingState[] = ['PROPOSED', 'NEGOTIATING', 'AGREED', 'ACTIVE'];

export type MilestoneDraft = {
  title: string;
  deliverables: string[];
  acceptanceCriteria: string[];
  allocationMinor: bigint | string;
  ruleIds?: string[];
  taskIds?: string[];
  public?: boolean;
};
export type AgreementDraft = {
  terms: string;
  currency: string;
  totalMinor: bigint | string;
  milestones: MilestoneDraft[];
};
type Party = 'FUNDER' | 'OWNER';

/** Canonical content of a version: the same draft always gives the same hash. */
export function canonicalAgreement(d: AgreementDraft) {
  if (!isCurrency(d.currency)) throw new ValidationError('money.unknown_currency', { currency: d.currency });
  const total = money(d.totalMinor, d.currency);
  if (total.amountMinor <= 0n) throw new ValidationError('funding.total_positive');
  if (!d.terms.trim()) throw new ValidationError('funding.terms_required');
  if (!d.milestones.length) throw new ValidationError('funding.milestones_required');
  const milestones = d.milestones.map((m) => {
    const a = money(m.allocationMinor, d.currency);
    if (a.amountMinor < 0n) throw new ValidationError('funding.negative_allocation');
    return {
      title: m.title.trim(),
      deliverables: m.deliverables,
      acceptanceCriteria: m.acceptanceCriteria,
      allocationMinor: a.amountMinor.toString(),
      ruleIds: m.ruleIds ?? [],
      taskIds: m.taskIds ?? [],
      public: m.public ?? false,
    };
  });
  const allocated = sum(
    milestones.map((m) => money(m.allocationMinor, d.currency)),
    d.currency,
  );
  if (allocated.amountMinor !== total.amountMinor)
    throw new ValidationError('funding.allocations_mismatch', {
      total: total.amountMinor.toString(),
      allocated: allocated.amountMinor.toString(),
    });
  return {
    terms: d.terms.trim(),
    currency: d.currency,
    totalMinor: total.amountMinor.toString(),
    milestones,
  };
}

/**
 * Funding proposals and agreements (P3.2). No money moves: these are commitments between a verified funder
 * and a project owner. Activation needs both parties' approval of the same version hash.
 */
/** Which sides a user can act for on a proposal; neither → it doesn't exist for them (404). */
export function fundingSides(p: Pick<FundingDetail, 'funderOrg' | 'project'>, uid: string) {
  const f =
    p.funderOrg.type === 'FUNDER' && p.funderOrg.verificationStatus === 'VERIFIED'
      ? (p.funderOrg.memberships.find((m) => m.userId === uid)?.role ?? null)
      : null;
  const o = p.project.members.find((m) => m.userId === uid)?.role ?? null;
  const out = {
    funder: f && PROPOSER_ROLES.includes(f) ? f : null,
    funderApprover: !!f && APPROVER_ROLES.includes(f),
    owner: o === 'OWNER' || o === 'MAINTAINER' ? o : null,
    ownerApprover: o === 'OWNER',
  };
  if (!out.funder && !out.owner) throw new NotFoundError('funding.not_found');
  return out;
}

/** Weights → exact allocations; refs the context doesn't contain are dropped. */
export function normalizeSuggestions(s: MilestoneSuggestion[], ctx: FundingContext, totalMinor: bigint) {
  const rules = new Set(ctx.gaps.map((g) => g.ruleId));
  const tasks = new Set(ctx.tasks.map((t) => t.id));
  const kept = s.filter((m) => m.title.trim() && m.acceptanceCriteria.length).slice(0, 12);
  if (!kept.length) return [];
  const parts = allocate(
    money(totalMinor, ctx.currency),
    kept.map((m) => Math.max(1, Math.min(100, Math.round(m.weight)))),
  );
  return kept.map((m, i) => ({
    title: m.title.trim().slice(0, 200),
    deliverables: m.deliverables.slice(0, 20),
    acceptanceCriteria: m.acceptanceCriteria.slice(0, 20),
    allocationMinor: parts[i]!.amountMinor.toString(),
    ruleIds: m.ruleIds.filter((r) => rules.has(r)),
    taskIds: m.taskIds.filter((t) => tasks.has(t)),
    public: false,
  }));
}

/** Without AI: one milestone per indicator with open gaps, weighted by how many gaps it has. */
export function standardSuggestions(ctx: FundingContext): MilestoneSuggestion[] {
  const by = new Map<string, FundingContext['gaps']>();
  for (const g of ctx.gaps) by.set(g.indicator, [...(by.get(g.indicator) ?? []), g]);
  return [...by.entries()].map(([indicator, gs]) => ({
    title: `Indicator ${indicator}: ${gs[0]!.requirement.split(':')[0]}`,
    deliverables: gs.map((g) => g.requirement),
    acceptanceCriteria: gs.map((g) => `${g.ruleId} is met in a new assessment`),
    weight: gs.length,
    ruleIds: gs.map((g) => g.ruleId),
    taskIds: ctx.tasks.filter((t) => t.ruleIds.some((r) => gs.some((g) => g.ruleId === r))).map((t) => t.id),
  }));
}

export function createFundingService({
  uow,
  clock,
  tokens,
  advisor,
  standard = CURRENT_STANDARD,
}: {
  uow: UnitOfWork;
  clock: Clock;
  tokens: Tokens;
  advisor?: FundingAdvisor;
  standard?: StandardVersion;
}) {
  const userId = (actor: Actor) => {
    if (actor.kind !== 'user') throw new UnauthenticatedError();
    return actor.userId;
  };
  const sides = fundingSides;
  const load = async (r: Pick<Repositories, 'funding'>, id: string) => {
    const p = await r.funding.find(id);
    if (!p) throw new NotFoundError('funding.not_found');
    return p;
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
      targetType: 'funding_proposal',
      targetId: id,
      summary,
      reason,
    });
  const event = (r: Repositories, id: string, kind: string, by: Party, rev: number) =>
    r.outbox.add({
      type: FUNDING_UPDATED,
      aggregateId: id,
      dedupeKey: `${FUNDING_UPDATED}:${id}:${rev}`,
      payload: { kind, by },
    });
  const move = async (
    r: Repositories,
    p: FundingDetail,
    to: FundingState,
    extra: Parameters<Repositories['funding']['update']>[2] = {},
  ) => {
    if (p.state !== to) assertTransition(fundingStateMachine, p.state, to);
    if (!(await r.funding.update(p.id, p.revision, { ...extra, state: to })))
      throw new ConflictError('funding.changed');
  };
  const latest = (p: FundingDetail) => p.agreements[0] ?? null;

  /** BigInt → string for JSON. */
  const view = (p: FundingDetail, uid?: string) => ({
    id: p.id,
    state: p.state,
    notes: p.notes,
    currency: p.currency,
    proposedTotalMinor: p.proposedTotalMinor?.toString() ?? null,
    activeAgreementId: p.activeAgreementId,
    cancelReason: p.cancelReason,
    funderOrg: { id: p.funderOrg.id, name: p.funderOrg.name },
    project: { id: p.project.id, name: p.project.name, slug: p.project.slug },
    you: uid ? sides(p, uid) : null,
    agreements: p.agreements.map((a) => ({
      id: a.id,
      version: a.version,
      contentHash: a.contentHash,
      terms: a.terms,
      totalMinor: a.totalMinor.toString(),
      currency: a.currency,
      milestones: a.milestones as ReturnType<typeof canonicalAgreement>['milestones'],
      createdAt: a.createdAt,
      approvals: a.approvals.map((x) => ({
        party: x.party,
        contentHash: x.contentHash,
        approvedAt: x.approvedAt,
      })),
    })),
  });

  async function addVersion(r: Repositories, p: FundingDetail, draft: AgreementDraft, by: string) {
    const c = canonicalAgreement(draft);
    const v = await r.funding.addAgreement({
      proposalId: p.id,
      version: (latest(p)?.version ?? 0) + 1,
      contentHash: tokens.hash(JSON.stringify(c)),
      terms: c.terms,
      totalMinor: BigInt(c.totalMinor),
      currency: c.currency,
      milestones: c.milestones,
      createdById: by,
    });
    return { v, c };
  }

  return {
    /** A verified funder signals interest in an accepted public project. */
    async expressInterest(
      actor: Actor,
      input: { funderOrgId: string; projectSlug: string; notes?: string },
      meta?: RequestMeta,
    ) {
      const uid = userId(actor);
      return uow.run(async (r) => {
        const org = await r.organizations.findById(input.funderOrgId);
        const role = org?.memberships.find((m) => m.userId === uid)?.role;
        const verified = org?.type === 'FUNDER' && org.verificationStatus === 'VERIFIED';
        authorize(actor, 'funding.propose', {
          funderOrgs: role ? [{ verified, role }] : [],
          now: clock.now(),
        });
        if (!org || !verified || !role || !PROPOSER_ROLES.includes(role))
          throw new ForbiddenError('funding.verified_funder_required');
        // Public, accepted projects only (the public page knows the slug, not the id).
        const projectId = await r.publicProjects.idBySlug(input.projectSlug);
        const project = projectId ? await r.projects.findById(projectId) : null;
        if (!project || project.state !== 'APPROVED') throw new NotFoundError('project.not_found');
        const p = await r.funding.create({
          funderOrgId: org.id,
          projectId: project.id,
          notes: (input.notes ?? '').slice(0, 4000),
          createdById: uid,
        });
        await event(r, p.id, 'interest', 'FUNDER', 0);
        await audit(r, actor, 'funding.interest', p.id, meta, { projectId: project.id, funderOrgId: org.id });
        return p;
      });
    },

    /** Funder: first version of the agreement. */
    async propose(actor: Actor, id: string, draft: AgreementDraft, meta?: RequestMeta) {
      const uid = userId(actor);
      return uow.run(async (r) => {
        await r.funding.lock(id);
        const p = await load(r, id);
        if (!sides(p, uid).funder) throw new ForbiddenError('funding.funder_only');
        const { v, c } = await addVersion(r, p, draft, uid);
        await move(r, p, 'PROPOSED', { currency: c.currency, proposedTotalMinor: BigInt(c.totalMinor) });
        await event(r, id, 'proposed', 'FUNDER', p.revision + 1);
        await audit(r, actor, 'funding.propose', id, meta, { version: v.version, hash: v.contentHash });
        return { version: v.version, contentHash: v.contentHash };
      });
    },

    /** Either side: a new version. Earlier approvals don't carry over. On an ACTIVE agreement this is an amendment. */
    async revise(actor: Actor, id: string, draft: AgreementDraft, meta?: RequestMeta) {
      const uid = userId(actor);
      return uow.run(async (r) => {
        await r.funding.lock(id);
        const p = await load(r, id);
        const s = sides(p, uid);
        if (!OPEN.includes(p.state)) throw new ConflictError('funding.not_open');
        const { v, c } = await addVersion(r, p, draft, uid);
        await move(r, p, p.state === 'ACTIVE' ? 'ACTIVE' : 'NEGOTIATING', {
          currency: c.currency,
          proposedTotalMinor: BigInt(c.totalMinor),
        });
        await event(
          r,
          id,
          p.state === 'ACTIVE' ? 'amended' : 'revised',
          s.funder ? 'FUNDER' : 'OWNER',
          p.revision + 1,
        );
        await audit(r, actor, p.state === 'ACTIVE' ? 'funding.amend' : 'funding.revise', id, meta, {
          version: v.version,
          hash: v.contentHash,
        });
        return { version: v.version, contentHash: v.contentHash };
      });
    },

    /** Approve the latest version, naming the hash you reviewed. Both approvals on one version → AGREED. */
    async approve(
      actor: Actor,
      id: string,
      input: { party: Party; version: number; contentHash: string },
      meta?: RequestMeta,
    ) {
      const uid = userId(actor);
      return uow.run(async (r) => {
        await r.funding.lock(id);
        const p = await load(r, id);
        const s = sides(p, uid);
        if (input.party === 'FUNDER' ? !s.funderApprover : !s.ownerApprover)
          throw new ForbiddenError('funding.approver_only');
        if (!OPEN.includes(p.state)) throw new ConflictError('funding.not_open');
        const a = latest(p);
        if (!a || a.version !== input.version || a.contentHash !== input.contentHash)
          throw new ConflictError('funding.stale_version');
        if (
          !(await r.funding.approve({
            agreementId: a.id,
            party: input.party,
            approverUserId: uid,
            contentHash: a.contentHash,
          }))
        )
          throw new ConflictError('funding.already_approved');
        const both = new Set([...a.approvals.map((x) => x.party), input.party]).size === 2;
        if (both && p.state !== 'ACTIVE') await move(r, p, 'AGREED');
        else if (!(await r.funding.update(p.id, p.revision, {}))) throw new ConflictError('funding.changed');
        await event(r, id, both ? 'agreed' : 'approved', input.party, p.revision + 1);
        await audit(r, actor, 'funding.approve', id, meta, {
          version: a.version,
          party: input.party,
          hash: a.contentHash,
        });
        return { agreed: both };
      });
    },

    /** Only when both parties approved the same version hash. Amendments switch the active version the same way. */
    async activate(actor: Actor, id: string, meta?: RequestMeta) {
      const uid = userId(actor);
      return uow.run(async (r) => {
        await r.funding.lock(id);
        const p = await load(r, id);
        const s = sides(p, uid);
        const a = latest(p);
        const ok =
          !!a &&
          (['FUNDER', 'OWNER'] as const).every((party) =>
            a.approvals.some((x) => x.party === party && x.contentHash === a.contentHash),
          );
        if (!ok || (p.state !== 'AGREED' && p.state !== 'ACTIVE'))
          throw new PreconditionFailedError('funding.not_agreed');
        if (p.activeAgreementId === a.id) throw new ConflictError('funding.already_active');
        await move(r, p, 'ACTIVE', { activeAgreementId: a.id });
        await r.milestones.materialize(
          id,
          (a.milestones as ReturnType<typeof canonicalAgreement>['milestones']).map((m, position) => ({
            position,
            agreementId: a.id,
            title: m.title,
            deliverables: m.deliverables,
            acceptanceCriteria: m.acceptanceCriteria,
            allocationMinor: BigInt(m.allocationMinor),
            currency: a.currency,
            ruleIds: m.ruleIds,
            taskIds: m.taskIds,
            public: m.public,
          })),
          clock.now(),
        );
        await event(r, id, 'activated', s.funder ? 'FUNDER' : 'OWNER', p.revision + 1);
        await audit(r, actor, 'funding.activate', id, meta, { version: a.version, hash: a.contentHash });
        return { activeVersion: a.version };
      });
    },

    async cancel(actor: Actor, id: string, reason: string, meta?: RequestMeta) {
      const uid = userId(actor);
      const why = reason.trim();
      if (why.length < 10) throw new ValidationError('funding.reason_required');
      return uow.run(async (r) => {
        await r.funding.lock(id);
        const p = await load(r, id);
        const s = sides(p, uid);
        await move(r, p, 'CANCELLED', { cancelReason: why });
        await event(r, id, 'cancelled', s.funder ? 'FUNDER' : 'OWNER', p.revision + 1);
        await audit(r, actor, 'funding.cancel', id, meta, undefined, why);
        return { state: 'CANCELLED' as const };
      });
    },

    /** Ask the Funding Agent for a milestone plan for this total (P3.3). Either side, open proposals only. */
    async requestDraft(actor: Actor, id: string, input: { currency: string; totalMinor: string }) {
      const uid = userId(actor);
      const total = money(input.totalMinor, input.currency);
      if (total.amountMinor <= 0n) throw new ValidationError('funding.total_positive');
      return uow.run(async (r) => {
        const p = await load(r, id);
        sides(p, uid);
        if (!OPEN.includes(p.state) && p.state !== 'INTEREST') throw new ConflictError('funding.not_open');
        const d = await r.funding.createDraft({
          proposalId: id,
          requestedById: uid,
          currency: total.currency,
          totalMinor: total.amountMinor,
        });
        await r.outbox.add({
          type: FUNDING_DRAFT_REQUESTED,
          aggregateId: d.id,
          dedupeKey: `${FUNDING_DRAFT_REQUESTED}:${d.id}`,
        });
        return { draftId: d.id };
      });
    },

    async latestDraft(actor: Actor, id: string) {
      const uid = userId(actor);
      sides(await load(uow.read, id), uid);
      const d = await uow.read.funding.latestDraft(id);
      return (
        d && {
          id: d.id,
          status: d.status,
          source: d.source,
          currency: d.currency,
          totalMinor: d.totalMinor.toString(),
          milestones: d.milestones as ReturnType<typeof normalizeSuggestions> | null,
          createdAt: d.createdAt,
        }
      );
    },

    /** Worker: build the plan. AI failure falls back to the standard-based plan, so a draft always appears. */
    async processDraft(draftId: string, opts: { correlationId?: string } = {}) {
      const d = await uow.read.funding.findDraft(draftId);
      if (!d || d.status !== 'PENDING') return 'skipped';
      const p = await load(uow.read, d.proposalId);
      const [run, tasks] = await Promise.all([
        uow.read.assessment.currentRun(p.projectId),
        uow.read.tasks.list(p.projectId, {}),
      ]);
      const ctx: FundingContext = {
        projectName: p.project.name,
        currency: d.currency,
        total: format(money(d.totalMinor, d.currency)),
        gaps: (run?.rules ?? [])
          .filter(
            (x) => x.applicability === 'APPLICABLE' && (x.status === 'NOT_MET' || x.status === 'PARTIAL'),
          )
          .map((x) => {
            const ind = standard.indicators.find((i) => i.id === x.indicator);
            return {
              ruleId: x.ruleId,
              indicator: x.indicator,
              requirement: `${ind?.name ?? x.indicator}: ${ind?.requirement ?? ''}`,
              gaps: x.gaps,
            };
          }),
        tasks: tasks
          .filter((t) => !['CLOSED', 'ACCEPTED'].includes(t.state))
          .map((t) => ({
            id: t.id,
            title: t.title,
            state: t.state,
            ruleIds: t.indicators.map((i) => i.ruleId),
          })),
      };
      let source = 'STANDARD';
      let milestones = advisor
        ? normalizeSuggestions(
            await advisor
              .draftMilestones({ ...ctx, proposalId: p.id, projectId: p.projectId }, opts)
              .catch(() => []),
            ctx,
            d.totalMinor,
          )
        : [];
      if (milestones.length) source = 'AI';
      else milestones = normalizeSuggestions(standardSuggestions(ctx), ctx, d.totalMinor);
      if (!milestones.length)
        // Nothing open to fund against: one milestone for the whole amount, to edit.
        milestones = normalizeSuggestions(
          [
            {
              title: 'Agreed deliverables',
              deliverables: [],
              acceptanceCriteria: ['Deliverables accepted by the funder'],
              weight: 1,
              ruleIds: [],
              taskIds: [],
            },
          ],
          ctx,
          d.totalMinor,
        );
      await uow.run((r) => r.funding.finishDraft(draftId, { status: 'DONE', source, milestones }));
      return source;
    },

    async get(actor: Actor, id: string) {
      const uid = userId(actor);
      return view(await load(uow.read, id), uid);
    },

    async listForProject(actor: Actor, projectId: string) {
      const { ctx } = await loadProjectForAuthz(uow.read, actor, projectId, clock.now());
      authorize(actor, 'project.viewPrivate', ctx, {
        hideAs: 'not_found',
        notFoundCode: 'project.not_found',
      });
      return (await uow.read.funding.forProject(projectId)).map((p) => ({
        id: p.id,
        state: p.state,
        funder: p.funderOrg.name,
        currency: p.currency,
        proposedTotalMinor: p.proposedTotalMinor?.toString() ?? null,
        updatedAt: p.updatedAt,
      }));
    },

    async listForOrg(actor: Actor, orgId: string) {
      const uid = userId(actor);
      const org = await uow.read.organizations.findById(orgId);
      if (!org?.memberships.some((m) => m.userId === uid)) throw new NotFoundError('organization.not_found');
      return (await uow.read.funding.forOrg(orgId)).map((p) => ({
        id: p.id,
        state: p.state,
        project: p.project,
        currency: p.currency,
        proposedTotalMinor: p.proposedTotalMinor?.toString() ?? null,
        updatedAt: p.updatedAt,
      }));
    },
  };
}
export type FundingService = ReturnType<typeof createFundingService>;
