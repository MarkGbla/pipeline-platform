import type { UnitOfWork } from '@pipeline/db';
import { CURRENT_STANDARD, type StandardVersion } from '@pipeline/dpg-standard';
import { authorize } from '../authz/guard';
import type { Clock } from '../ports/clock';
import type { AssistantAnswer, AssistantContext, ProjectAssistant } from '../ports/project-assistant';
import { loadProjectForAuthz } from '../projects/project.service';
import type { Actor } from '../shared/actor';
import {
  NotFoundError,
  PreconditionFailedError,
  UnauthenticatedError,
  ValidationError,
} from '../shared/errors';
import { enforceLimit } from '../shared/rate-limit';
import { taskDedupeHash } from '../tasks/engineering.service';

export const ASSISTANT_REQUESTED = 'assistant.requested';
export const ASSISTANT_RETENTION_MS = 90 * 86400_000;

/** Keep only refs the context actually contains, so every cited fact points at real data. */
export function groundAnswer(a: AssistantAnswer, ctx: AssistantContext): AssistantAnswer {
  const known = new Set([...ctx.rules.map((r) => r.ruleId), ...ctx.tasks.map((t) => t.id)]);
  const rules = new Set(ctx.rules.map((r) => r.ruleId));
  return {
    facts: a.facts.map((f) => ({ text: f.text, refs: f.refs.filter((r) => known.has(r)) })),
    recommendations: a.recommendations,
    proposedTasks: a.proposedTasks.map((t) =>
      t.ruleId && !rules.has(t.ruleId) ? { ...t, ruleId: undefined } : t,
    ),
  };
}

/** Project assistant (P2.8): private Q&A over the project's own assessment and roadmap. */
export function createAssistantService({
  uow,
  clock,
  assistant,
  standard = CURRENT_STANDARD,
}: {
  uow: UnitOfWork;
  clock: Clock;
  assistant?: ProjectAssistant;
  standard?: StandardVersion;
}) {
  const userId = (actor: Actor) => {
    if (actor.kind !== 'user') throw new UnauthenticatedError();
    return actor.userId;
  };
  const canView = async (actor: Actor, projectId: string) => {
    const { project, ctx } = await loadProjectForAuthz(uow.read, actor, projectId, clock.now());
    authorize(actor, 'project.viewPrivate', ctx, { hideAs: 'not_found', notFoundCode: 'project.not_found' });
    return project;
  };

  return {
    async ask(actor: Actor, projectId: string, text: string) {
      const uid = userId(actor);
      await canView(actor, projectId);
      const now = clock.now();
      const expiresAt = new Date(now.getTime() + ASSISTANT_RETENTION_MS);
      return uow.run(async (r) => {
        await enforceLimit(r, 'assistant', uid, now);
        await r.assistant.create({ projectId, userId: uid, role: 'USER', content: { text }, expiresAt });
        const reply = await r.assistant.create({
          projectId,
          userId: uid,
          role: 'ASSISTANT',
          content: {},
          status: 'PENDING',
          expiresAt,
        });
        await r.outbox.add({
          type: ASSISTANT_REQUESTED,
          aggregateId: reply.id,
          dedupeKey: `${ASSISTANT_REQUESTED}:${reply.id}`,
        });
        return { messageId: reply.id };
      });
    },

    async thread(actor: Actor, projectId: string) {
      const uid = userId(actor);
      await canView(actor, projectId);
      return { messages: await uow.read.assistant.thread(projectId, uid) };
    },

    /** Worker: answer one pending message. */
    async process(messageId: string, opts: { correlationId?: string; finalAttempt?: boolean } = {}) {
      const msg = await uow.read.assistant.find(messageId);
      if (!msg || msg.status !== 'PENDING') return 'skipped';
      if (!assistant) {
        await uow.run((r) =>
          r.assistant.finish(messageId, { status: 'FAILED', error: 'assistant.unavailable' }),
        );
        return 'unavailable';
      }
      const [project, run, tasks, history] = await Promise.all([
        uow.read.projects.findById(msg.projectId),
        uow.read.assessment.currentRun(msg.projectId),
        uow.read.tasks.list(msg.projectId, {}),
        uow.read.assistant.thread(msg.projectId, msg.userId, 20),
      ]);
      const context: AssistantContext = {
        projectName: project?.name ?? '',
        readiness: run?.readiness ?? null,
        rules: (run?.rules ?? []).map((x) => ({
          ruleId: x.ruleId,
          indicator: x.indicator,
          status: x.status,
          findings: x.findings,
          gaps: x.gaps,
        })),
        tasks: tasks.map((t) => ({
          id: t.id,
          title: t.title,
          state: t.state,
          ruleIds: t.indicators.map((i) => i.ruleId),
        })),
      };
      const done = history.filter(
        (m) => m.createdAt <= msg.createdAt && m.id !== msg.id && m.status === 'DONE',
      );
      const question = (done.at(-1)?.content as { text?: string } | null)?.text ?? '';
      const past = done.slice(0, -1).map((m) => ({
        role: m.role,
        text: m.role === 'USER' ? ((m.content as { text?: string }).text ?? '') : JSON.stringify(m.content),
      }));
      try {
        const answer = groundAnswer(
          await assistant.answer(
            { projectId: msg.projectId, question, history: past, context },
            { correlationId: opts.correlationId },
          ),
          context,
        );
        await uow.run((r) => r.assistant.finish(messageId, { status: 'DONE', content: answer }));
        return 'done';
      } catch (e) {
        if (opts.finalAttempt)
          await uow.run((r) =>
            r.assistant.finish(messageId, { status: 'FAILED', error: 'assistant.failed' }),
          );
        throw e;
      }
    },

    /** Turn one proposed task from an answer into a PROPOSED roadmap task (the maintainer confirmed it in the UI). */
    async proposeTask(actor: Actor, projectId: string, messageId: string, index: number) {
      const uid = userId(actor);
      return uow.run(async (r) => {
        const { ctx } = await loadProjectForAuthz(r, actor, projectId, clock.now());
        authorize(actor, 'task.manage', ctx, { hideAs: 'not_found', notFoundCode: 'project.not_found' });
        const msg = await r.assistant.find(messageId);
        if (!msg || msg.projectId !== projectId || msg.userId !== uid || msg.status !== 'DONE')
          throw new NotFoundError('assistant.not_found');
        const p = (msg.content as AssistantAnswer).proposedTasks?.[index];
        if (!p) throw new ValidationError('assistant.no_such_task');
        const rule = p.ruleId ? standard.rules.find((x) => x.id === p.ruleId) : undefined;
        const task = await r.tasks.create({
          projectId,
          title: p.title.slice(0, 140),
          description: p.description.slice(0, 4000),
          state: 'PROPOSED',
          source: 'AI',
          labels: ['assistant'],
          createdByUserId: uid,
          dedupeHash: taskDedupeHash(p.ruleId ?? 'assistant', p.title),
          rules: rule ? [{ ruleId: rule.id, indicator: rule.indicator }] : [],
        });
        if (!task) throw new PreconditionFailedError('task.duplicate');
        await r.tasks.addEvent({ taskId: task.id, actorUserId: uid, kind: 'created', toState: 'PROPOSED' });
        return { taskId: task.id };
      });
    },

    purgeExpired: () => uow.run((r) => r.assistant.purgeExpired(clock.now())),
  };
}
export type AssistantService = ReturnType<typeof createAssistantService>;
