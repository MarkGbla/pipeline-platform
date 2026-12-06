import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  CHANGE_RUNS_PER_HOUR,
  REASSESS_DEBOUNCE_MS,
  createAssessmentService,
  PRELIMINARY,
  createGitHubService,
  type GitHubClient,
} from '../src';
import { startHarness, type Harness } from './harness';

const MIT =
  'MIT License\n\nCopyright (c) 2026\n\nPermission is hereby granted, free of charge, to any person obtaining a copy';
let h: Harness;
const repo = { head: 'c1', files: new Map<string, string>() };
const fake: GitHubClient = {
  listInstallationRepositories: async () => [],
  getInstallation: async () => null,
  userAccessibleRepositoryIds: async () => [],
  getRepository: async () => ({
    id: 100,
    fullName: 'org/water',
    defaultBranch: 'main',
    private: false,
    htmlUrl: '',
    headSha: repo.head,
  }),
  getTree: async () => ({
    truncated: false,
    entries: [...repo.files].map(([path, content]) => ({
      path,
      sha: `${path}@${content.length}`,
      size: content.length,
    })),
  }),
  getFileContent: async ({ path }) => repo.files.get(path) ?? null,
  getActivity: async () => null,
  findIssueByMarker: async () => null,
  createIssue: async () => ({ number: 1 }),
};

let projectId: string;
let services: ReturnType<typeof build>;
const build = () => {
  const assessment = createAssessmentService({
    uow: h.uow,
    clock: h.clock,
    syncProject: (id) => github.syncProject(id),
  });
  const github = createGitHubService({
    uow: h.uow,
    clock: h.clock,
    github: fake,
    signer: { sign: () => '', verify: () => null },
    verifier: { verify: () => true },
    onSynced: (p, sha, paths) => assessment.onRepositoryChanged(p, paths, sha),
  });
  return { assessment, github };
};
const runs = () => h.prisma.assessmentRun.findMany({ where: { projectId }, orderBy: { createdAt: 'asc' } });
const indicator2 = async (runId: string) =>
  (await h.prisma.indicatorResult.findFirst({ where: { runId, indicator: '2' } }))?.status;

beforeAll(async () => {
  h = await startHarness();
  services = build();
  await h.prisma.sdg.create({ data: { id: 6, code: 'SDG6', title: 'Clean Water' } });
  const owner = await h.user('owner@example.org');
  const p = await h.prisma.project.create({
    data: {
      slug: 'water',
      name: 'Water',
      summary: 'Maps wells',
      problem: 'Unmapped wells',
      state: 'APPROVED',
      ownerUserId: owner.userId,
      sdgs: { create: { sdgId: 6 } },
    },
  });
  projectId = p.id;
  const inst = await h.prisma.gitHubInstallation.create({
    data: { installationId: 1n, accountLogin: 'org', accountType: 'Organization' },
  });
  await h.prisma.repository.create({
    data: {
      githubRepoId: 100n,
      installationRowId: inst.id,
      projectId,
      fullName: 'org/water',
      defaultBranch: 'main',
      isPrimary: true,
    },
  });
  repo.files
    .set('LICENSE', MIT)
    .set('README.md', '# Water\n\nInstall with docker compose up.')
    .set('package.json', '{"name":"water"}');
}, 120_000);
afterAll(() => h?.stop());

describe('event-driven reassessment (P2.1)', () => {
  it('baseline run syncs silently and assesses indicator 2 as met', async () => {
    const runId = (await services.assessment.requestSystemRun(projectId, 'baseline', 'approved'))!;
    expect(await services.assessment.execute(runId)).toBe('completed');
    expect(await indicator2(runId)).toBe('MET');
    expect(await runs()).toHaveLength(1); // the run's own sync didn't queue a follow-up
  });

  it('a duplicate push delivery is dropped; a burst of changes yields one debounced, targeted run', async () => {
    repo.files.delete('LICENSE');
    repo.head = 'c2';
    const body = JSON.stringify({
      ref: 'refs/heads/main',
      after: 'c2',
      repository: { id: 100, full_name: 'org/water', default_branch: 'main', private: false },
    });
    const hdrs = { signature: 'sha256=x', event: 'push', deliveryId: 'delivery-1' };
    expect(await services.github.receiveWebhook(body, hdrs)).toEqual({ duplicate: false });
    expect(await services.github.receiveWebhook(body, hdrs)).toEqual({ duplicate: true });
    const delivery = await h.prisma.webhookDelivery.findFirstOrThrow({ where: { deliveryId: 'delivery-1' } });
    await services.github.processWebhook(delivery.id);
    const repoRow = await h.prisma.repository.findFirstOrThrow({ where: { projectId } });
    expect(await services.github.syncRepository(repoRow.id)).toBe('synced');

    for (let i = 0; i < 19; i++) {
      h.advance(10_000);
      await services.assessment.onRepositoryChanged(projectId, ['README.md'], `c2-${i}`);
    }
    expect(await services.assessment.onRepositoryChanged(projectId, ['src/app.ts'], 'c2-x')).toBeNull();

    const all = await runs();
    expect(all).toHaveLength(2);
    const queued = all[1]!;
    expect(queued.status).toBe('QUEUED');
    expect(queued.targetRules).toEqual(
      expect.arrayContaining(['I2.license_file_present', 'I5.readme_present']),
    );
    expect(queued.targetRules).not.toContain('I1.sdg_selected');
    expect(await services.assessment.execute(queued.id)).toBe('deferred');

    h.advance(REASSESS_DEBOUNCE_MS + 1000);
    expect(await services.assessment.execute(queued.id)).toBe('completed');
    expect(await indicator2(queued.id)).not.toBe('MET');
    const [baseline, targeted] = await runs();
    expect(targeted!.readiness!).toBeLessThan(baseline!.readiness!);
    expect(targeted!.isCurrent).toBe(true);
    // Untouched rules carried forward with the same outcome.
    const sdg = await h.prisma.ruleResult.findMany({
      where: { ruleId: 'I1.sdg_selected' },
      orderBy: { id: 'asc' },
    });
    expect(sdg.map((x) => x.status)).toEqual([sdg[0]!.status, sdg[0]!.status]);
    expect(await h.prisma.ruleResult.count({ where: { runId: targeted!.id } })).toBe(
      await h.prisma.ruleResult.count({ where: { runId: baseline!.id } }),
    );
    expect(
      await h.prisma.outboxEvent.count({ where: { type: 'assessment.updated', aggregateId: projectId } }),
    ).toBe(2);
  });

  it('caps change-triggered runs per hour by delaying the next one', async () => {
    for (let i = 0; i < CHANGE_RUNS_PER_HOUR; i++)
      await h.prisma.assessmentRun.create({
        data: {
          projectId,
          standardVersion: '1.1.7',
          assessorVersion: '1',
          trigger: 'repository.changed',
          status: 'COMPLETED',
        },
      });
    const id = (await services.assessment.onRepositoryChanged(projectId, ['LICENSE'], 'c3'))!;
    const run = await h.prisma.assessmentRun.findUniqueOrThrow({ where: { id } });
    expect(run.notBefore!.getTime() - h.clock.now().getTime()).toBe(3600_000);
  });
});

describe('preliminary readiness check during review', () => {
  it('runs only for a project in review, and starts no owner-facing follow-ups', async () => {
    const owner = await h.user('prelim-owner@example.org');
    const p = await h.prisma.project.create({
      data: {
        slug: 'prelim',
        name: 'Prelim',
        summary: 's',
        problem: 'p',
        state: 'DRAFT',
        ownerUserId: owner.userId,
        sdgs: { create: { sdgId: 6 } },
      },
    });
    // A draft gets nothing, and only the preliminary trigger is allowed during review.
    expect(await services.assessment.requestSystemRun(p.id, PRELIMINARY, 'evt-0')).toBeNull();
    await h.prisma.project.update({ where: { id: p.id }, data: { state: 'UNDER_REVIEW' } });
    expect(await services.assessment.requestSystemRun(p.id, 'baseline', 'approved')).toBeNull();

    const runId = (await services.assessment.requestSystemRun(p.id, PRELIMINARY, 'evt-1'))!;
    expect(await services.assessment.execute(runId)).toBe('completed');
    const run = await h.prisma.assessmentRun.findUniqueOrThrow({ where: { id: runId } });
    expect([run.trigger, run.status, run.isCurrent]).toEqual([PRELIMINARY, 'COMPLETED', true]);
    // No assessment.updated event: no proposed tasks, owner notifications or application drafts follow.
    expect(
      await h.prisma.outboxEvent.count({ where: { type: 'assessment.updated', aggregateId: p.id } }),
    ).toBe(0);
  });

  it('still starts the owner follow-ups if the project was approved before the check ran', async () => {
    const owner = await h.user('prelim-owner2@example.org');
    const p = await h.prisma.project.create({
      data: {
        slug: 'prelim2',
        name: 'Prelim 2',
        summary: 's',
        problem: 'p',
        state: 'UNDER_REVIEW',
        ownerUserId: owner.userId,
      },
    });
    const runId = (await services.assessment.requestSystemRun(p.id, PRELIMINARY, 'evt-2'))!;
    await h.prisma.project.update({ where: { id: p.id }, data: { state: 'APPROVED' } });
    // The approval's baseline merges into the queued run instead of adding a second one.
    expect(await services.assessment.requestSystemRun(p.id, 'baseline', 'approved')).toBeNull();
    expect(await services.assessment.execute(runId)).toBe('completed');
    expect(
      await h.prisma.outboxEvent.count({ where: { type: 'assessment.updated', aggregateId: p.id } }),
    ).toBe(1);
  });
});
