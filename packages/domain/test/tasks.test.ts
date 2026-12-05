import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  TASK_ACCEPTED,
  createAssessmentService,
  createEngineeringService,
  createTaskService,
  type Actor,
  type EngineeringAdvisor,
} from '../src';
import { startHarness, type Harness } from './harness';

let h: Harness;
let projectId: string;
let owner: Actor;
let stranger: Actor;
let baselineRunId: string;

beforeAll(async () => {
  h = await startHarness();
  await h.prisma.sdg.create({ data: { id: 4, code: 'SDG4', title: 'Education' } });
  owner = await h.user('owner@example.org');
  stranger = await h.user('stranger@example.org');
  const p = await h.prisma.project.create({
    data: {
      slug: 'school',
      name: 'School',
      summary: 'Open school records',
      problem: 'Paper records',
      state: 'APPROVED',
      ownerUserId: (owner as { userId: string }).userId,
      sdgs: { create: { sdgId: 4 } },
      members: { create: { userId: (owner as { userId: string }).userId, role: 'OWNER' } },
    },
  });
  projectId = p.id;
  const assessment = createAssessmentService({ uow: h.uow, clock: h.clock });
  baselineRunId = (await assessment.requestSystemRun(projectId, 'baseline', 'approved'))!;
  expect(await assessment.execute(baselineRunId)).toBe('completed');
}, 120_000);
afterAll(() => h?.stop());

describe('engineering agent and roadmap (P2.2)', () => {
  it('a missing license yields a proposed task linked to indicator 2 with an evidence requirement', async () => {
    const failing: EngineeringAdvisor = { advise: async () => Promise.reject(new Error('AI off')) };
    const engineering = createEngineeringService({ uow: h.uow, advisor: failing });
    const { proposed } = await engineering.proposeFromRun(baselineRunId);
    expect(proposed).toBeGreaterThan(0);

    const { tasks } = await createTaskService({ uow: h.uow, clock: h.clock }).list(owner, projectId);
    const license = tasks.find((t) => t.indicators.some((i) => i.ruleId === 'I2.license_file_present'))!;
    expect(license).toMatchObject({ state: 'PROPOSED', source: 'AI', priority: 'HIGH' });
    expect(license.indicators[0]!.indicator).toBe('2');
    expect((license.guidance as { evidenceNeeded: string[] }).evidenceNeeded).toEqual([
      'A LICENSE file in the repository root',
    ]);
    // No tasks for owner attestations.
    expect(tasks.every((t) => t.indicators.every((i) => !i.ruleId.startsWith('I9.')))).toBe(true);
    // Dedupe: running again proposes nothing new.
    expect(await engineering.proposeFromRun(baselineRunId)).toEqual({ proposed: 0 });
  });

  it('hides the roadmap from non-members and only maintainers manage it', async () => {
    const svc = createTaskService({ uow: h.uow, clock: h.clock });
    await expect(svc.list(stranger, projectId)).rejects.toMatchObject({ code: 'project.not_found' });
    const { tasks } = await svc.list(owner, projectId);
    await expect(svc.transition(stranger, tasks[0]!.id, 'OPEN')).rejects.toMatchObject({
      code: 'task.not_found',
    });
  });

  it('accepting work queues a targeted reassessment and does not mark the rule met', async () => {
    const svc = createTaskService({ uow: h.uow, clock: h.clock });
    const { tasks } = await svc.list(owner, projectId);
    const t = tasks.find((x) => x.indicators.some((i) => i.ruleId === 'I2.license_file_present'))!;
    for (const to of ['OPEN', 'IN_PROGRESS', 'IN_REVIEW', 'ACCEPTED'] as const)
      await svc.transition(owner, t.id, to);
    await expect(svc.transition(owner, t.id, 'OPEN')).rejects.toMatchObject({
      code: 'task.invalid_transition',
    });

    const rule = await h.prisma.ruleResult.findFirstOrThrow({
      where: { runId: baselineRunId, ruleId: 'I2.license_file_present' },
    });
    expect(rule.status).not.toBe('MET');
    const evt = await h.prisma.outboxEvent.findFirstOrThrow({
      where: { type: TASK_ACCEPTED, aggregateId: t.id },
    });
    const payload = evt.payload as { projectId: string; ruleIds: string[] };
    const assessment = createAssessmentService({ uow: h.uow, clock: h.clock });
    const runId = await assessment.requestRulesRun(payload.projectId, payload.ruleIds, 'task.accepted', t.id);
    const run = await h.prisma.assessmentRun.findUniqueOrThrow({ where: { id: runId! } });
    expect(run).toMatchObject({ status: 'QUEUED', trigger: 'task.accepted' });
    expect(run.targetRules).toEqual(['I2.license_file_present']);
  });

  it('merges a duplicate: it closes and its rule links move to the kept task', async () => {
    const svc = createTaskService({ uow: h.uow, clock: h.clock });
    const a = await svc.create(owner, projectId, {
      title: 'Write setup docs',
      ruleIds: ['I5.setup_instructions'],
    });
    const b = await svc.create(owner, projectId, {
      title: 'Document install',
      ruleIds: ['I5.architecture_docs'],
    });
    await svc.merge(owner, b.id, a.id);
    const kept = await svc.get(owner, a.id);
    expect(kept.indicators.map((i) => i.ruleId)).toEqual(['I5.architecture_docs', 'I5.setup_instructions']);
    const { tasks } = await svc.list(owner, projectId);
    expect(tasks.map((x) => x.id)).not.toContain(b.id);
    await expect(svc.update(owner, a.id, 99, { title: 'x' })).rejects.toMatchObject({
      code: 'task.revision_conflict',
    });
  });
});
