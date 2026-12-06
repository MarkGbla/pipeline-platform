import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  TASK_ACCEPTED,
  createAssessmentService,
  createEngineeringService,
  createGitHubService,
  createTaskService,
  taskMarker,
  type Actor,
  type GitHubClient,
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

describe('GitHub issue publishing (P2.3)', () => {
  const issues: { number: number; body: string }[] = [];
  let permissions: Record<string, string> = { issues: 'write' };
  const fake = {
    getInstallation: async () => ({
      id: 7,
      accountLogin: 'org',
      accountType: 'Organization',
      suspended: false,
      permissions,
    }),
    getActivity: async () => null,
    findIssueByMarker: async (_i: number, _r: string, marker: string) =>
      issues.find((x) => x.body.includes(marker))?.number ?? null,
    createIssue: async (_i: number, _r: string, issue: { body: string }) => {
      issues.push({ number: issues.length + 10, body: issue.body });
      return { number: issues.length + 9 };
    },
  } as unknown as GitHubClient;
  const github = () =>
    createGitHubService({
      uow: h.uow,
      clock: h.clock,
      github: fake,
      signer: { sign: () => '', verify: () => null },
      verifier: { verify: () => true },
    });
  let taskId: string;

  beforeAll(async () => {
    const inst = await h.prisma.gitHubInstallation.create({
      data: { installationId: 7n, accountLogin: 'org', accountType: 'Organization' },
    });
    await h.prisma.repository.create({
      data: {
        githubRepoId: 700n,
        installationRowId: inst.id,
        projectId,
        fullName: 'org/school',
        defaultBranch: 'main',
        isPrimary: true,
      },
    });
    taskId = (
      await createTaskService({ uow: h.uow, clock: h.clock }).create(owner, projectId, {
        title: 'Add a privacy policy',
      })
    ).id;
  });

  it('is forbidden until the owner opts in, and only the owner can opt in', async () => {
    const svc = createTaskService({ uow: h.uow, clock: h.clock });
    await expect(svc.publishIssue(owner, taskId)).rejects.toMatchObject({
      code: 'task.issue_publishing_not_authorized',
    });
    await expect(svc.setIssuePublishing(stranger, projectId, true)).rejects.toMatchObject({
      code: 'project.not_found',
    });
    await svc.setIssuePublishing(owner, projectId, true);
    expect(await svc.publishIssue(owner, taskId)).toEqual({ status: 'queued' });
  });

  it('needs the issues: write permission', async () => {
    permissions = {};
    expect(await github().publishTaskIssue(taskId)).toBe('not_permitted');
    permissions = { issues: 'write' };
  });

  it('a retried job does not create a second issue', async () => {
    expect(await github().publishTaskIssue(taskId)).toBe('published');
    expect(await github().publishTaskIssue(taskId)).toBe('already');
    // Crash between creating the issue and saving its number: the marker finds it.
    await h.prisma.task.update({ where: { id: taskId }, data: { githubIssueNumber: null } });
    expect(await github().publishTaskIssue(taskId)).toBe('published');
    expect(issues).toHaveLength(1);
    expect(issues[0]!.body).toContain(taskMarker(taskId));
  });

  it('closing the issue and merging a PR are hints only: the task state does not change', async () => {
    const issueNumber = (await h.prisma.task.findUniqueOrThrow({ where: { id: taskId } })).githubIssueNumber!;
    const deliver = async (id: string, event: string, payload: object) => {
      await github().receiveWebhook(JSON.stringify(payload), { signature: 'x', event, deliveryId: id });
      const d = await h.prisma.webhookDelivery.findFirstOrThrow({ where: { deliveryId: id } });
      await github().processWebhook(d.id);
    };
    const repository = { id: 700, full_name: 'org/school', default_branch: 'main', private: false };
    await deliver('i-1', 'issues', { action: 'closed', repository, issue: { number: issueNumber } });
    await deliver('pr-1', 'pull_request', {
      action: 'closed',
      repository,
      pull_request: {
        id: 9001,
        number: 42,
        merged: true,
        body: `Closes #${issueNumber}`,
        user: { id: 1, login: 'dev' },
      },
    });
    const t = await h.prisma.task.findUniqueOrThrow({ where: { id: taskId }, include: { events: true } });
    expect(t.state).toBe('OPEN');
    expect(t.githubPrNumbers).toEqual([42]);
    expect(t.events.map((e) => e.kind)).toEqual(
      expect.arrayContaining(['github.issue_closed', 'github.pr_merged']),
    );
  });
});
