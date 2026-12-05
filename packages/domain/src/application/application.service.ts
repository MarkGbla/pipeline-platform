import type { Repositories, UnitOfWork } from '@pipeline/db';
import { CURRENT_STANDARD, type StandardVersion } from '@pipeline/dpg-standard';
import { validateAnswerValue } from '../assessment/assessment.service';
import { authorize } from '../authz/guard';
import type { Clock } from '../ports/clock';
import { loadProjectForAuthz } from '../projects/project.service';
import type { Actor } from '../shared/actor';
import { ConflictError, NotFoundError, UnauthenticatedError, ValidationError } from '../shared/errors';
import { auditActor, auditMeta, type RequestMeta } from '../shared/request-meta';

type Question = StandardVersion['questions'][number];
export type AnswerState = 'MISSING' | 'AI_DRAFT' | 'OWNER_EDITED' | 'OWNER_CONFIRMED';
/** Where a drafted value came from; shown next to the answer and exported. */
export type SourceRef = {
  kind: 'project_profile' | 'repository_scan' | 'assessment_results' | 'contribution_records' | 'owner_input';
  ref: string;
  label: string;
};
type Answer = {
  questionId: string;
  value: unknown;
  state: AnswerState;
  sources: SourceRef[];
  suggestedUpdate: { value: unknown; sources: SourceRef[]; at: string } | null;
  revision: number;
};

const empty = (v: unknown) => v == null || v === '' || (Array.isArray(v) && v.length === 0);

/** Is the question asked, given the other answers (`askedWhen`)? */
export function isAsked(q: Question, byId: Map<string, Pick<Answer, 'value'>>) {
  if (!q.askedWhen) return true;
  const v = byId.get(q.askedWhen.question)?.value;
  return Array.isArray(v)
    ? v.some((x) => q.askedWhen!.in.includes(String(x)))
    : q.askedWhen.in.includes(String(v));
}

/** Completeness and the validation summary: what blocks a complete application and what still needs the owner. */
export function checkApplication(questions: Question[], answers: Answer[]) {
  const byId = new Map(answers.map((a) => [a.questionId, a]));
  const asked = questions.filter((q) => isAsked(q, byId));
  const required = asked.filter((q) => q.required);
  const answered = required.filter((q) => !empty(byId.get(q.id)?.value));
  const issues = asked.flatMap((q) => {
    const a = byId.get(q.id);
    const out: {
      questionId: string;
      kind: 'missing_required' | 'unconfirmed' | 'suggestion_pending' | 'invalid';
    }[] = [];
    if (q.required && empty(a?.value)) out.push({ questionId: q.id, kind: 'missing_required' });
    if (a && !empty(a.value)) {
      try {
        validateAnswerValue(q, a.value);
      } catch {
        out.push({ questionId: q.id, kind: 'invalid' });
      }
      if (a.state !== 'OWNER_CONFIRMED') out.push({ questionId: q.id, kind: 'unconfirmed' });
    }
    if (a?.suggestedUpdate) out.push({ questionId: q.id, kind: 'suggestion_pending' });
    return out;
  });
  return {
    requiredTotal: required.length,
    requiredAnswered: answered.length,
    confirmed: asked.filter((q) => byId.get(q.id)?.state === 'OWNER_CONFIRMED').length,
    asked: asked.length,
    issues,
    // Ready to copy into the official portal: every asked required answer present, valid and confirmed.
    complete: !issues.some(
      (i) =>
        i.kind === 'missing_required' ||
        i.kind === 'invalid' ||
        (i.kind === 'unconfirmed' && required.some((q) => q.id === i.questionId)),
    ),
  };
}

/**
 * Application drafts (P3.6). Owners edit and confirm; agents only fill MISSING/AI_DRAFT answers and otherwise
 * leave a `suggestedUpdate` (enforced in the repository's WHERE clause). Nothing is ever sent to the DPGA.
 */
export function createApplicationService({
  uow,
  clock,
  standard = CURRENT_STANDARD,
}: {
  uow: UnitOfWork;
  clock: Clock;
  standard?: StandardVersion;
}) {
  const userId = (actor: Actor) => {
    if (actor.kind !== 'user') throw new UnauthenticatedError();
    return actor.userId;
  };
  const question = (questions: Question[], id: string) => {
    const q = questions.find((x) => x.id === id);
    if (!q) throw new ValidationError('assessment.unknown_question');
    return q;
  };
  /** The draft for a project, created on first use on the current form version. */
  async function draft(r: Pick<Repositories, 'application'>, projectId: string) {
    let d = await r.application.findDraft(projectId);
    if (!d) {
      const form = await r.application.upsertFormVersion(standard.version, standard.questions);
      await r.application.ensureDraft(projectId, form.id);
      d = (await r.application.findDraft(projectId))!;
    }
    return {
      ...d,
      questions: d.formVersion.questions as unknown as Question[],
      answers: d.answers as unknown as (Answer & { id: string; updatedAt: Date })[],
    };
  }
  const edit = async (r: Repositories, actor: Actor, projectId: string) => {
    const { ctx } = await loadProjectForAuthz(r, actor, projectId, clock.now());
    authorize(actor, 'project.edit', ctx, { hideAs: 'not_found', notFoundCode: 'project.not_found' });
  };
  const audit = (
    r: Repositories,
    actor: Actor,
    action: string,
    projectId: string,
    questionId: string,
    meta?: RequestMeta,
  ) =>
    r.audit.record({
      ...auditActor(actor),
      ...auditMeta(meta),
      action,
      targetType: 'project',
      targetId: projectId,
      summary: { questionId },
    });

  async function ownerWrite(
    actor: Actor,
    projectId: string,
    questionId: string,
    pick: (a: Answer | undefined) => {
      value: unknown;
      state: 'OWNER_EDITED' | 'OWNER_CONFIRMED';
      clearSuggestion?: boolean;
    },
    action: string,
    expectedRevision?: number,
    meta?: RequestMeta,
  ) {
    const uid = userId(actor);
    return uow.run(async (r) => {
      await edit(r, actor, projectId);
      const d = await draft(r, projectId);
      const q = question(d.questions, questionId);
      const { value, state, clearSuggestion } = pick(d.answers.find((a) => a.questionId === questionId));
      validateAnswerValue(q, value);
      const res = await r.application.ownerWrite(d.id, questionId, {
        value: value as never,
        state,
        userId: uid,
        expectedRevision,
        clearSuggestion,
        note: action,
      });
      if (!res) throw new ConflictError('application.changed');
      await audit(r, actor, `application.${action}`, projectId, questionId, meta);
      return { state, revision: res.revision };
    });
  }

  return {
    async get(actor: Actor, projectId: string) {
      const { ctx } = await loadProjectForAuthz(uow.read, actor, projectId, clock.now());
      authorize(actor, 'project.viewPrivate', ctx, {
        hideAs: 'not_found',
        notFoundCode: 'project.not_found',
      });
      const d = await uow.run((r) => draft(r, projectId));
      const byId = new Map(d.answers.map((a) => [a.questionId, a]));
      return {
        formVersion: d.formVersion.version,
        questions: d.questions.map((q) => ({
          ...q,
          asked: isAsked(q, byId),
          answer: byId.get(q.id) ?? {
            questionId: q.id,
            value: null,
            state: 'MISSING' as const,
            sources: [],
            suggestedUpdate: null,
            revision: 0,
          },
        })),
        check: checkApplication(d.questions, d.answers),
      };
    },

    editAnswer: (
      actor: Actor,
      projectId: string,
      questionId: string,
      value: unknown,
      expectedRevision?: number,
      meta?: RequestMeta,
    ) =>
      ownerWrite(
        actor,
        projectId,
        questionId,
        () => ({ value, state: 'OWNER_EDITED' }),
        'edit',
        expectedRevision,
        meta,
      ),

    /** Confirm the current value (or a corrected one) as the owner's own answer. */
    confirmAnswer: (
      actor: Actor,
      projectId: string,
      questionId: string,
      value: unknown | undefined,
      expectedRevision?: number,
      meta?: RequestMeta,
    ) =>
      ownerWrite(
        actor,
        projectId,
        questionId,
        (a) => {
          const v = value === undefined ? a?.value : value;
          if (empty(v)) throw new ValidationError('application.nothing_to_confirm');
          return { value: v, state: 'OWNER_CONFIRMED' };
        },
        'confirm',
        expectedRevision,
        meta,
      ),

    /** Adopt the agent's suggestion. The owner still confirms it separately. */
    acceptSuggestion: (actor: Actor, projectId: string, questionId: string, meta?: RequestMeta) =>
      ownerWrite(
        actor,
        projectId,
        questionId,
        (a) => {
          if (!a?.suggestedUpdate) throw new NotFoundError('application.no_suggestion');
          return { value: a.suggestedUpdate.value, state: 'OWNER_EDITED', clearSuggestion: true };
        },
        'accept_suggestion',
        undefined,
        meta,
      ),

    async rejectSuggestion(actor: Actor, projectId: string, questionId: string, meta?: RequestMeta) {
      userId(actor);
      return uow.run(async (r) => {
        await edit(r, actor, projectId);
        const d = await draft(r, projectId);
        if (!(await r.application.clearSuggestion(d.id, questionId)))
          throw new NotFoundError('application.no_suggestion');
        await audit(r, actor, 'application.reject_suggestion', projectId, questionId, meta);
        return { ok: true };
      });
    },

    async history(actor: Actor, projectId: string, questionId: string) {
      const { ctx } = await loadProjectForAuthz(uow.read, actor, projectId, clock.now());
      authorize(actor, 'project.viewPrivate', ctx, {
        hideAs: 'not_found',
        notFoundCode: 'project.not_found',
      });
      const d = await uow.read.application.findDraft(projectId);
      const a = d && (await uow.read.application.findAnswer(d.id, questionId));
      return a ? uow.read.application.revisions(a.id) : [];
    },

    /**
     * System/agent entry (worker only; no actor). Fills MISSING/AI_DRAFT answers; owner-touched answers only get a
     * suggestion. Values that don't fit the question are dropped, never stored.
     */
    async propose(
      projectId: string,
      items: { questionId: string; value: unknown; sources: SourceRef[] }[],
      actorKind: 'agent' | 'system' = 'agent',
    ) {
      return uow.run(async (r) => {
        const d = await draft(r, projectId);
        const out = { drafted: 0, suggested: 0, skipped: 0 };
        for (const it of items) {
          const q = d.questions.find((x) => x.id === it.questionId);
          const cur = d.answers.find((a) => a.questionId === it.questionId);
          const same = (v: unknown) => JSON.stringify(v) === JSON.stringify(it.value);
          if (
            !q ||
            empty(it.value) ||
            !it.sources.length ||
            same(cur?.value) ||
            (cur?.suggestedUpdate && same(cur.suggestedUpdate.value))
          ) {
            out.skipped++;
            continue;
          }
          try {
            validateAnswerValue(q, it.value);
          } catch {
            out.skipped++;
            continue;
          }
          out[
            await r.application.systemWrite(d.id, q.id, {
              value: it.value as never,
              sources: it.sources,
              actorKind,
              at: clock.now(),
            })
          ]++;
        }
        return out;
      });
    },
  };
}
export type ApplicationService = ReturnType<typeof createApplicationService>;
