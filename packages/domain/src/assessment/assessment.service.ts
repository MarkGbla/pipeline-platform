import type { Repositories, UnitOfWork } from '@pipeline/db';
import { CURRENT_STANDARD, impactedRules, type StandardVersion } from '@pipeline/dpg-standard';
import { authorize } from '../authz/guard';
import type { AssessmentInterpreter } from '../ports/assessment-interpreter';
import type { Clock } from '../ports/clock';
import { loadProjectForAuthz } from '../projects/project.service';
import type { Actor } from '../shared/actor';
import {
  ConflictError,
  DomainError,
  NotFoundError,
  PreconditionFailedError,
  RateLimitedError,
  ValidationError,
} from '../shared/errors';
import { auditActor, auditMeta, type RequestMeta } from '../shared/request-meta';
import { CHECKS } from './checks';
import {
  aggregate,
  applicability,
  attestationOutcome,
  evidenceCatalog,
  evidenceFingerprint,
  sanitizeAiOutcome,
  type ScoredRule,
} from './engine';
import type { AssessmentInput, AssessmentStatus, EvidenceRef, RuleOutcome } from './types';

export const ASSESSMENT_REQUESTED = 'assessment.requested';
/** Bump when checks or aggregation change, so results are reproducible per (commit, standard, assessor). */
export const ASSESSOR_VERSION = '1.0.0';
export const REASSESS_COOLDOWN_MS = 10 * 60 * 1000;
export const REASSESS_DAILY_QUOTA = 5;
export const ASSESSMENT_UPDATED = 'assessment.updated';
export const REPOSITORY_CHANGED = 'repository.changed';
/** A check run while a project is in review, for the admin deciding on it. Nothing owner-facing follows from it. */
export const PRELIMINARY = 'preliminary';
/** Repository changes wait this long for more changes before a targeted run starts; each change resets it. */
export const REASSESS_DEBOUNCE_MS = 5 * 60 * 1000;
export const CHANGE_RUNS_PER_HOUR = 6;
const RUNNING_RETRY_MS = 60_000;
const MAX_ANSWER_CHARS = 10_000;

/** Shape check for an answer to a standard question (attestations and application drafts). */
export function validateAnswerValue(q: StandardVersion['questions'][number], value: unknown) {
  const ok =
    (q.answerType === 'boolean' && typeof value === 'boolean') ||
    ((q.answerType === 'multi_choice' || q.answerType === 'url_list') &&
      Array.isArray(value) &&
      value.every((v) => typeof v === 'string')) ||
    (!['boolean', 'multi_choice', 'url_list'].includes(q.answerType) && typeof value === 'string');
  if (!ok || JSON.stringify(value).length > MAX_ANSWER_CHARS)
    throw new ValidationError('assessment.invalid_answer');
  if (
    q.options &&
    (q.answerType === 'single_choice'
      ? !q.options.includes(value as string)
      : q.answerType === 'multi_choice' && (value as string[]).some((v) => !q.options!.includes(v)))
  )
    throw new ValidationError('assessment.invalid_option');
}

type Deps = {
  uow: UnitOfWork;
  clock: Clock;
  interpreter?: AssessmentInterpreter;
  standard?: StandardVersion;
  /** Worker: refresh repository inventory before a run (ingest step). */
  syncProject?: (projectId: string) => Promise<void>;
};

export function createAssessmentService({
  uow,
  clock,
  interpreter,
  standard = CURRENT_STANDARD,
  syncProject,
}: Deps) {
  const system: Actor = { kind: 'system', name: 'assessment' };
  const record = (
    r: Repositories,
    actor: Actor,
    action: string,
    projectId: string,
    meta?: RequestMeta,
    summary?: object,
    reason?: string,
  ) =>
    r.audit.record({
      ...auditActor(actor),
      ...auditMeta(meta),
      action,
      targetType: 'project',
      targetId: projectId,
      summary,
      reason,
    });

  async function enqueue(
    r: Repositories,
    projectId: string,
    trigger: string,
    key: string,
    correlationId?: string,
    opts: { targetRules?: string[]; notBefore?: Date } = {},
  ) {
    const run = await r.assessment.createRun({
      projectId,
      standardVersion: standard.version,
      assessorVersion: ASSESSOR_VERSION,
      trigger,
      ...opts,
    });
    await r.outbox.add({
      type: ASSESSMENT_REQUESTED,
      aggregateId: run.id,
      dedupeKey: `${ASSESSMENT_REQUESTED}:${projectId}:${key}`,
      correlationId,
      availableAt: opts.notBefore,
    });
    return run.id;
  }

  /** Re-publish a queued run's job for later (debounce extended, or another run of the project is running). */
  const defer = (runId: string, at: Date, correlationId?: string) =>
    uow.run((r) =>
      r.outbox.add({
        type: ASSESSMENT_REQUESTED,
        aggregateId: runId,
        dedupeKey: `${ASSESSMENT_REQUESTED}:${runId}:${at.getTime()}:${clock.now().getTime()}`,
        correlationId,
        availableAt: at,
      }),
    );

  type RunRule = NonNullable<
    Awaited<ReturnType<UnitOfWork['read']['assessment']['currentRun']>>
  >['rules'][number];
  const fromResult = (x: RunRule): RuleOutcome & { applicable: boolean; rationale?: string } => ({
    status: x.status,
    confidence: (x.confidence ?? undefined) as RuleOutcome['confidence'],
    findings: x.findings ?? undefined,
    gaps: x.gaps,
    actions: x.recommendedActions,
    evidence: x.evidence.map(({ evidence: e }) => ({
      ref: e.ref,
      sourceType: e.sourceType as EvidenceRef['sourceType'], // runs only create these three kinds
      path: e.path ?? undefined,
      sha: e.sha ?? undefined,
      commitSha: e.commitSha ?? undefined,
      lineStart: e.lineStart ?? undefined,
      lineEnd: e.lineEnd ?? undefined,
      excerpt: e.excerpt ?? undefined,
      visibility: e.visibility,
    })),
    applicable: x.applicability === 'APPLICABLE',
    rationale: x.applicabilityRationale ?? undefined,
  });

  async function loadInput(projectId: string): Promise<AssessmentInput & { repoHealthy: boolean }> {
    const project = await uow.read.projects.findById(projectId);
    if (!project) throw new NotFoundError('project.not_found');
    const repos = await uow.read.github.listForProject(projectId);
    const repo = repos.find((x) => x.connectionHealth === 'HEALTHY' && x.lastSyncedCommitSha);
    const files = repo ? await uow.read.github.listInventory(repo.id) : [];
    const answers = await uow.read.assessment.listAnswers(projectId);
    return {
      project,
      repo: repo ? { fullName: repo.fullName, commitSha: repo.lastSyncedCommitSha!, files } : null,
      answers: answers.map((a) => ({ questionId: a.questionId, value: a.value, verified: !!a.verifiedAt })),
      repoHealthy: repos.length === 0 || repos.some((x) => x.connectionHealth === 'HEALTHY'),
    };
  }

  return {
    /** Owner/maintainer reassessment: cooldown and daily quota; 202 with the run id to poll. */
    async requestReassessment(actor: Actor, projectId: string, meta?: RequestMeta) {
      return uow.run(async (r) => {
        const { project, ctx } = await loadProjectForAuthz(r, actor, projectId, clock.now());
        authorize(actor, 'project.edit', ctx, { hideAs: 'not_found', notFoundCode: 'project.not_found' });
        if (project.state !== 'APPROVED')
          throw new PreconditionFailedError('assessment.project_not_approved');
        const now = clock.now();
        const last = await r.assessment.latestRun(projectId);
        if (last && (last.status === 'QUEUED' || last.status === 'RUNNING'))
          throw new ConflictError('assessment.already_running');
        if (last && now.getTime() - last.createdAt.getTime() < REASSESS_COOLDOWN_MS)
          throw new DomainError('RATE_LIMITED', 'assessment.cooldown', 'assessment.cooldown', {
            retryAt: new Date(last.createdAt.getTime() + REASSESS_COOLDOWN_MS),
          });
        if (
          (await r.assessment.countRunsSince(projectId, new Date(now.getTime() - 864e5), ['manual'])) >=
          REASSESS_DAILY_QUOTA
        )
          throw new RateLimitedError('assessment.daily_quota');
        const runId = await enqueue(r, projectId, 'manual', `manual:${now.getTime()}`, meta?.correlationId);
        await record(r, actor, 'assessment.request', projectId, meta, { runId });
        return { runId, status: 'QUEUED' as const };
      });
    },

    /**
     * System triggers: preliminary during review, baseline on approval, repository changes, overrides. Skips if a
     * run is already pending.
     */
    async requestSystemRun(projectId: string, trigger: string, key: string, correlationId?: string) {
      return uow.run(async (r) => {
        const project = await r.projects.findById(projectId);
        const allowed =
          project?.state === 'APPROVED' || (trigger === PRELIMINARY && project?.state === 'UNDER_REVIEW');
        if (!allowed) return null;
        // One pending run per project: a queued targeted run is widened to a full one. A run that is already
        // running doesn't block: the new run waits for it (see execute), so the change is never lost.
        const queued = await r.assessment.queuedRun(projectId);
        if (queued) {
          if (queued.targetRules.length) await r.assessment.updateQueued(queued.id, { targetRules: [] });
          return null;
        }
        return enqueue(r, projectId, trigger, `${trigger}:${key}`, correlationId);
      });
    },

    /**
     * Repository changed (after a sync): queue a targeted, debounced run for the rules the paths affect.
     * Later changes merge into the same queued run and push its start back; unmatched paths do nothing.
     */
    async onRepositoryChanged(
      projectId: string,
      changedPaths: string[],
      commitSha: string,
      correlationId?: string,
    ) {
      const rules = impactedRules(standard, changedPaths);
      return this.requestRulesRun(projectId, rules, REPOSITORY_CHANGED, commitSha, correlationId);
    },

    /**
     * Targeted, debounced run for specific rules (repository changes, accepted tasks). Merges into a queued
     * run and pushes its start back; at most CHANGE_RUNS_PER_HOUR runs per trigger an hour.
     */
    async requestRulesRun(
      projectId: string,
      ruleIds: string[],
      trigger: string,
      key: string,
      correlationId?: string,
    ) {
      const known = new Set(standard.rules.map((x) => x.id));
      const rules = ruleIds.filter((x) => known.has(x));
      if (!rules.length) return null;
      return uow.run(async (r) => {
        const project = await r.projects.findById(projectId);
        if (project?.state !== 'APPROVED') return null;
        const now = clock.now().getTime();
        const queued = await r.assessment.queuedRun(projectId);
        if (queued) {
          // A queued full run (manual, baseline) already covers everything; don't delay it.
          if (queued.notBefore)
            await r.assessment.updateQueued(queued.id, {
              targetRules: queued.targetRules.length ? [...new Set([...queued.targetRules, ...rules])] : [],
              notBefore: new Date(now + REASSESS_DEBOUNCE_MS),
            });
          return queued.id;
        }
        const recent = await r.assessment.countRunsSince(projectId, new Date(now - 3600_000), [trigger]);
        // shortcut: past the hourly cap the run waits a full hour rather than until the oldest run leaves the window; refine if busy repositories need it.
        const delay = recent >= CHANGE_RUNS_PER_HOUR ? 3600_000 : REASSESS_DEBOUNCE_MS;
        return enqueue(r, projectId, trigger, `${key}:${now}`, correlationId, {
          targetRules: rules,
          notBefore: new Date(now + delay),
        });
      });
    },

    /** Worker: deterministic checks → AI checks → attestations → overrides → aggregate → snapshot (stale-write guarded). */
    async execute(
      runId: string,
      opts: { correlationId?: string } = {},
    ): Promise<'completed' | 'skipped' | 'failed' | 'deferred'> {
      const run = await uow.read.assessment.findRun(runId);
      if (!run || run.status !== 'QUEUED') return 'skipped';
      const startAt = clock.now();
      if (run.notBefore && run.notBefore > startAt) {
        await defer(runId, run.notBefore, opts.correlationId);
        return 'deferred';
      }
      // shortcut: check-then-start, so two runs released in the same instant could overlap; the stale-write guard keeps results consistent. Use an advisory lock if it shows up.
      if (await uow.read.assessment.hasRunning(run.projectId, runId)) {
        await defer(runId, new Date(startAt.getTime() + RUNNING_RETRY_MS), opts.correlationId);
        return 'deferred';
      }
      if ((await uow.run((r) => r.assessment.markRunning(runId, clock.now()))).count !== 1) return 'skipped';
      try {
        // A sync failure leaves the last inventory in place; the run still assesses what we have.
        await syncProject?.(run.projectId).catch(() => undefined);
        const input = await loadInput(run.projectId);
        const catalog = evidenceCatalog(input);
        const prev = await uow.read.assessment.currentRun(run.projectId);
        // Targeted run: carry forward untouched rules, unless overridden (the raw status isn't stored) or any of
        // their repository evidence changed or disappeared (the impact map is an optimisation, this is the check).
        const fileSha = new Map(input.repo?.files.map((f) => [`repo:${f.path}`, f.sha]) ?? []);
        const carry = new Map(
          run.targetRules.length && prev?.standardVersion === standard.version
            ? prev.rules
                .filter(
                  (x) =>
                    !run.targetRules.includes(x.ruleId) &&
                    !x.overrideId &&
                    x.evidence.every(
                      ({ evidence: e }) =>
                        e.sourceType !== 'REPO_FILE' || (e.sha && fileSha.get(e.ref) === e.sha),
                    ),
                )
                .map((x) => [x.ruleId, x] as const)
            : [],
        );
        const outcomes = new Map<string, RuleOutcome & { applicable: boolean; rationale?: string }>();
        const aiRules: typeof standard.rules = [];
        for (const rule of standard.rules) {
          const kept = carry.get(rule.id);
          if (kept) {
            outcomes.set(rule.id, fromResult(kept));
            continue;
          }
          const app = applicability(rule, input);
          if (!app.applicable) {
            outcomes.set(rule.id, {
              status: 'NOT_ASSESSED',
              gaps: [],
              actions: [],
              evidence: [],
              applicable: false,
              rationale: app.rationale,
            });
          } else if (rule.type === 'deterministic') {
            const check = CHECKS[rule.id];
            outcomes.set(rule.id, {
              ...(check
                ? check(input)
                : { status: 'NOT_ASSESSED', gaps: ['No automated check yet'], actions: [], evidence: [] }),
              applicable: true,
            });
          } else if (rule.type === 'ai_interpretation') {
            aiRules.push(rule);
          } else {
            outcomes.set(rule.id, {
              ...attestationOutcome(rule, standard.questions, input),
              applicable: true,
            });
          }
        }
        // No AI rule re-evaluated (all carried forward): keep the previous run's AI availability.
        let aiAvailable = !aiRules.length && carry.size > 0 && !!prev?.aiAvailable;
        if (aiRules.length) {
          const unavailable = (why: string): RuleOutcome => ({
            status: 'NOT_ASSESSED',
            gaps: [why],
            actions: ['Reassess when AI checks are available, or ask a reviewer to verify.'],
            evidence: [],
          });
          try {
            if (!interpreter) throw new Error('AI checks are turned off');
            const results = await interpreter.interpret(
              {
                projectId: run.projectId,
                rules: aiRules.map((x) => ({ id: x.id, evidence: x.evidence, guidance: x.guidance })),
                data: input,
                refs: [...catalog.keys()],
              },
              { correlationId: opts.correlationId, runId },
            );
            aiAvailable = true;
            for (const rule of aiRules) {
              const res = results.find((x) => x.ruleId === rule.id);
              outcomes.set(rule.id, {
                ...(res
                  ? sanitizeAiOutcome(res, catalog)
                  : unavailable('The AI returned no result for this rule')),
                applicable: true,
              });
            }
          } catch {
            for (const rule of aiRules)
              outcomes.set(rule.id, { ...unavailable('AI checks were unavailable'), applicable: true });
          }
        }

        const overrides = await uow.read.assessment.activeOverrides(run.projectId);
        const challenged: string[] = [];
        const ruleRows = standard.rules.map((rule) => {
          const o = outcomes.get(rule.id)!;
          const fp = evidenceFingerprint(o.evidence);
          const ov = overrides.find((x) => x.ruleId === rule.id);
          let status: AssessmentStatus = o.status;
          let overrideId: string | null = null;
          if (ov && o.applicable) {
            if (ov.evidenceFingerprint === fp) {
              status = ov.status;
              overrideId = ov.id;
            } else challenged.push(ov.id);
          }
          return { rule, o, fp, status, overrideId };
        });
        const scored: ScoredRule[] = ruleRows.map((x) => ({
          rule: x.rule,
          applicable: x.o.applicable,
          status: x.status,
        }));
        const agg = aggregate(standard, scored);

        await uow.run(async (r) => {
          // Evidence: reuse unchanged refs, supersede changed ones, invalidate files that disappeared.
          const current = await r.assessment.currentEvidence(run.projectId);
          const byRef = new Map(current.map((e) => [e.ref, e]));
          const idFor = new Map<string, string>();
          const superseded: string[] = [];
          const used = new Map<string, EvidenceRef>();
          for (const x of ruleRows) for (const e of x.o.evidence) used.set(e.ref, e);
          for (const [ref, e] of used) {
            const prev = byRef.get(ref);
            if (prev && (prev.sha ?? prev.excerpt ?? '') === (e.sha ?? e.excerpt ?? '')) {
              idFor.set(ref, prev.id);
              continue;
            }
            if (prev) superseded.push(prev.id);
            idFor.set(ref, (await r.assessment.createEvidence({ projectId: run.projectId, ...e })).id);
          }
          await r.assessment.setValidity(superseded, 'SUPERSEDED');
          const repoPaths = new Set(input.repo?.files.map((f) => `repo:${f.path}`) ?? []);
          const repoEvidence = current.filter(
            (e) => e.sourceType === 'REPO_FILE' && !superseded.includes(e.id),
          );
          if (input.repo)
            await r.assessment.setValidity(
              repoEvidence.filter((e) => !repoPaths.has(e.ref)).map((e) => e.id),
              'INVALIDATED',
            );
          else if (!input.repoHealthy)
            await r.assessment.setValidity(
              repoEvidence.map((e) => e.id),
              'STALE',
            );

          for (const id of challenged) await r.assessment.challengeOverride(id, runId);
          await r.assessment.saveResults(
            runId,
            agg.indicators,
            ruleRows.map((x) => ({
              ruleId: x.rule.id,
              indicator: x.rule.indicator,
              ruleType: x.rule.type,
              mandatory: x.rule.mandatory,
              status: x.status,
              applicability: x.o.applicable ? 'APPLICABLE' : 'NOT_APPLICABLE',
              applicabilityRationale: x.o.rationale ?? null,
              confidence: x.o.confidence ?? null,
              findings: x.o.findings ?? null,
              gaps: x.o.gaps,
              recommendedActions: x.o.actions,
              evidenceFingerprint: x.fp,
              overrideId: x.overrideId,
              evidenceIds: [...new Set(x.o.evidence.map((e) => idFor.get(e.ref)!))],
            })),
          );
          await r.assessment.completeRun(runId, {
            commitSha: input.repo?.commitSha ?? null,
            metCount: agg.metCount,
            readiness: agg.readiness,
            aiAvailable,
            completedAt: clock.now(),
          });
          // Stale-write guard: only current if the commit is still the latest synced one and no newer run completed.
          const latestSha =
            (await r.github.listForProject(run.projectId)).find(
              (x) => x.connectionHealth === 'HEALTHY' && x.lastSyncedCommitSha,
            )?.lastSyncedCommitSha ?? null;
          if ((input.repo?.commitSha ?? null) === latestSha)
            await r.assessment.promoteIfLatest(runId, run.projectId, run.createdAt);
          // A preliminary run informs the admin only: no proposed tasks, owner notices or application drafts.
          // If the project was approved meanwhile, the baseline merged into this run, so the follow-ups go ahead.
          if (run.trigger !== PRELIMINARY || (await r.projects.findById(run.projectId))?.state === 'APPROVED')
            await r.outbox.add({
              type: ASSESSMENT_UPDATED,
              aggregateId: run.projectId,
              dedupeKey: `${ASSESSMENT_UPDATED}:${runId}`,
              correlationId: opts.correlationId,
              payload: {
                runId,
                readiness: agg.readiness,
                previousReadiness: prev?.readiness ?? null,
                metCount: agg.metCount,
                targetRules: run.targetRules,
              },
            });
          await record(r, system, 'assessment.complete', run.projectId, opts, {
            runId,
            metCount: agg.metCount,
            readiness: agg.readiness,
          });
        });
        return 'completed';
      } catch (e) {
        await uow.run((r) => r.assessment.failRun(runId, String((e as Error)?.message ?? e), clock.now()));
        return 'failed';
      }
    },

    /** Owner dashboard data: current run with rules and evidence, the previous run for comparison, history. */
    async dashboard(actor: Actor, projectId: string) {
      const { project, ctx } = await loadProjectForAuthz(uow.read, actor, projectId, clock.now());
      authorize(actor, 'project.viewPrivate', ctx, {
        hideAs: 'not_found',
        notFoundCode: 'project.not_found',
      });
      const [current, runs, answers, overrides, repositories] = await Promise.all([
        uow.read.assessment.currentRun(projectId),
        uow.read.assessment.listRuns(projectId),
        uow.read.assessment.listAnswers(projectId),
        uow.read.assessment.overrideHistory(projectId),
        uow.read.github.listForProject(projectId),
      ]);
      const previous = current
        ? await uow.read.assessment.previousCompleted(projectId, current.createdAt)
        : null;
      const last = runs[0];
      const cooldownUntil = last ? new Date(last.createdAt.getTime() + REASSESS_COOLDOWN_MS) : null;
      return {
        project: { id: project.id, name: project.name, slug: project.slug, state: project.state },
        standard: {
          version: standard.version,
          indicators: standard.indicators,
          questions: standard.questions,
        },
        current,
        previous: previous && {
          id: previous.id,
          readiness: previous.readiness,
          metCount: previous.metCount,
          completedAt: previous.completedAt,
          indicators: previous.indicators,
        },
        runs,
        answers: answers.map((a) => ({
          questionId: a.questionId,
          value: a.value,
          answeredAt: a.answeredAt,
          verified: !!a.verifiedAt,
        })),
        overrides,
        repositories: repositories.map((x) => ({
          id: x.id,
          fullName: x.fullName,
          connectionHealth: x.connectionHealth,
          healthReason: x.healthReason,
          lastSyncedAt: x.lastSyncedAt,
          isPrimary: x.isPrimary,
        })),
        reassess: {
          cooldownUntil: cooldownUntil && cooldownUntil > clock.now() ? cooldownUntil : null,
          running: !!last && (last.status === 'QUEUED' || last.status === 'RUNNING'),
        },
      };
    },

    /** Reviewer view (admin, step-up): current run with evidence and the owner's answers, to verify and override. */
    async reviewView(actor: Actor, projectId: string) {
      authorize(actor, 'admission.decide', { now: clock.now() });
      const [current, answers, overrides] = await Promise.all([
        uow.read.assessment.currentRun(projectId),
        uow.read.assessment.listAnswers(projectId),
        uow.read.assessment.overrideHistory(projectId),
      ]);
      return { current, answers, overrides, questions: standard.questions };
    },

    /** Poll one run's status. */
    async getRun(actor: Actor, projectId: string, runId: string) {
      const { ctx } = await loadProjectForAuthz(uow.read, actor, projectId, clock.now());
      authorize(actor, 'project.viewPrivate', ctx, {
        hideAs: 'not_found',
        notFoundCode: 'project.not_found',
      });
      const run = await uow.read.assessment.findRun(runId);
      if (!run || run.projectId !== projectId) throw new NotFoundError('assessment.not_found');
      return {
        id: run.id,
        status: run.status,
        readiness: run.readiness,
        metCount: run.metCount,
        isCurrent: run.isCurrent,
        error: run.status === 'FAILED' ? 'assessment.failed' : null,
      };
    },

    /** Owner answers a standard question (attestation). A changed answer needs fresh verification. */
    async answer(actor: Actor, projectId: string, questionId: string, value: unknown, meta?: RequestMeta) {
      const q = standard.questions.find((x) => x.id === questionId);
      if (!q) throw new ValidationError('assessment.unknown_question');
      validateAnswerValue(q, value);
      if (actor.kind !== 'user') throw new ValidationError('assessment.user_required');
      return uow.run(async (r) => {
        const { ctx } = await loadProjectForAuthz(r, actor, projectId, clock.now());
        authorize(actor, 'project.edit', ctx, { hideAs: 'not_found', notFoundCode: 'project.not_found' });
        await r.assessment.upsertAnswer(projectId, questionId, value as never, actor.userId, clock.now());
        await record(r, actor, 'assessment.answer', projectId, meta, { questionId });
      });
    },

    /** Reviewer verifies an attestation answer (admin, step-up). */
    async verifyAnswer(actor: Actor, projectId: string, questionId: string, meta?: RequestMeta) {
      authorize(actor, 'admission.decide', { now: clock.now() });
      await uow.run(async (r) => {
        if (
          !(await r.assessment.verifyAnswer(
            projectId,
            questionId,
            (actor as { userId: string }).userId,
            clock.now(),
          ))
        )
          throw new NotFoundError('assessment.answer_not_found');
        await record(r, actor, 'assessment.answer.verify', projectId, meta, { questionId });
      });
    },

    /**
     * Reviewer override of one rule in the current run (admin, step-up; reuses admission.decide). Requires a
     * rationale and at least one piece of the project's evidence; audited; a rerun is queued to re-aggregate.
     */
    async override(
      actor: Actor,
      ruleResultId: string,
      status: AssessmentStatus,
      rationale: string,
      evidenceIds: string[],
      meta?: RequestMeta,
    ) {
      authorize(actor, 'admission.decide', { now: clock.now() });
      const why = rationale.trim();
      if (why.length < 10) throw new ValidationError('assessment.rationale_required');
      if (evidenceIds.length === 0) throw new ValidationError('assessment.evidence_required');
      const projectId = await uow.run(async (r) => {
        const rr = await r.assessment.findRuleResult(ruleResultId);
        if (!rr) throw new NotFoundError('assessment.rule_not_found');
        if (!rr.run.isCurrent) throw new ConflictError('assessment.not_current');
        if (
          (await r.assessment.findEvidence(rr.run.projectId, evidenceIds)).length !==
          new Set(evidenceIds).size
        )
          throw new ValidationError('assessment.unknown_evidence');
        const ov = await r.assessment.createOverride({
          projectId: rr.run.projectId,
          ruleId: rr.ruleId,
          status,
          rationale: why,
          evidenceIds,
          evidenceFingerprint: rr.evidenceFingerprint,
          actorUserId: (actor as { userId: string }).userId,
        });
        await r.assessment.applyOverrideToResult(ruleResultId, status, ov.id);
        await record(
          r,
          actor,
          'assessment.override',
          rr.run.projectId,
          meta,
          { ruleId: rr.ruleId, from: rr.status, to: status },
          why,
        );
        return rr.run.projectId;
      });
      await this.requestSystemRun(projectId, 'override', ruleResultId, meta?.correlationId);
    },
  };
}
export type AssessmentService = ReturnType<typeof createAssessmentService>;
