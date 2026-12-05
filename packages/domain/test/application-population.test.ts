import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createApplicationPopulationService,
  createApplicationService,
  createAssessmentService,
  createGitHubService,
  groundDrafts,
  type Actor,
  type ApplicationDrafter,
  type GitHubClient,
} from '../src';
import { startHarness, type Harness } from './harness';

const MIT =
  'MIT License\n\nCopyright (c) 2026\n\nPermission is hereby granted, free of charge, to any person obtaining a copy';
const files = new Map([
  ['LICENSE', MIT],
  ['README.md', '# Water\n\nInstall with docker compose up.'],
  ['package.json', '{"name":"water"}'],
]);
const fake = {
  getRepository: async () => ({
    id: 100,
    fullName: 'org/water',
    defaultBranch: 'main',
    private: false,
    htmlUrl: '',
    headSha: 'c1',
  }),
  getTree: async () => ({
    truncated: false,
    entries: [...files].map(([path, c]) => ({ path, sha: `${path}@${c.length}`, size: c.length })),
  }),
  getFileContent: async ({ path }: { path: string }) => files.get(path) ?? null,
} as unknown as GitHubClient;

let h: Harness;
let owner: Actor & { kind: 'user' };
let projectId: string;
let app: ReturnType<typeof createApplicationService>;
const answer = async (q: string) =>
  (await app.get(owner, projectId)).questions.find((x) => x.id === q)!.answer;

beforeAll(async () => {
  h = await startHarness();
  await h.prisma.sdg.create({ data: { id: 6, code: 'SDG6', title: 'Clean Water' } });
  owner = await h.user('owner@example.org');
  projectId = (
    await h.prisma.project.create({
      data: {
        slug: 'water',
        name: 'Water',
        summary: 'Maps wells',
        problem: 'Unmapped wells',
        category: 'OPEN_SOFTWARE',
        license: 'MIT',
        state: 'APPROVED',
        ownerUserId: owner.userId,
        sdgs: { create: { sdgId: 6, rationale: 'Clean water access' } },
        members: { create: { userId: owner.userId, role: 'OWNER' } },
      },
    })
  ).id;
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
  const github = createGitHubService({
    uow: h.uow,
    clock: h.clock,
    github: fake,
    signer: { sign: () => '', verify: () => null },
    verifier: { verify: () => true },
  });
  const assessment = createAssessmentService({
    uow: h.uow,
    clock: h.clock,
    syncProject: (id) => github.syncProject(id),
  });
  await assessment.answer(owner, projectId, 'i9a.pii_handling', 'not_collected');
  const runId = (await assessment.requestSystemRun(projectId, 'baseline', 'approved'))!;
  expect(await assessment.execute(runId)).toBe('completed');
  app = createApplicationService({ uow: h.uow, clock: h.clock });
}, 120_000);
afterAll(() => h?.stop());

describe('Application Agent progressive population (P3.7)', () => {
  it('maps verified profile, scan evidence and owner answers to cited drafts', async () => {
    const pop = createApplicationPopulationService({ uow: h.uow, clock: h.clock, application: app });
    expect((await pop.populate(projectId)).drafted).toBeGreaterThan(5);
    expect(await answer('general.name')).toMatchObject({ value: 'Water', state: 'AI_DRAFT' });
    expect(await answer('general.category')).toMatchObject({ value: ['open_software'] });
    expect(await answer('general.source_location')).toMatchObject({
      value: ['https://github.com/org/water'],
    });
    expect(await answer('i1.sdgs')).toMatchObject({ value: ['SDG 6: Clean Water'] });
    expect(await answer('i2.licenses')).toMatchObject({ value: ['MIT'] });
    const lic = await answer('i2.license_evidence');
    expect(lic.value).toEqual([
      expect.stringMatching(/^https:\/\/github\.com\/org\/water\/blob\/.+\/LICENSE$/),
    ]);
    expect(lic.sources[0]).toMatchObject({ kind: 'repository_scan', label: 'LICENSE' });
    expect(await answer('i9a.pii_handling')).toMatchObject({
      value: 'not_collected',
      sources: [expect.objectContaining({ kind: 'owner_input' })],
    });
    // Unresolved mandatory fields stay flagged.
    expect((await app.get(owner, projectId)).check.issues).toContainEqual({
      questionId: 'i3.owner',
      kind: 'missing_required',
    });
  });

  it('a confirmed answer is never silently replaced; the AI only cites evidence it was given', async () => {
    await app.confirmAnswer(owner, projectId, 'general.name', 'Water Maps');
    await app.confirmAnswer(owner, projectId, 'i1.relevance', 'Our own words');
    const drafter: ApplicationDrafter = {
      draft: async () => [
        { questionId: 'i1.relevance', value: 'Helps SDG 6', refs: ['project:sdg:6'] },
        { questionId: 'i8.open_standards', value: 'Uses made-up standards', refs: ['rule:I99.fake'] },
        { questionId: 'general.name', value: 'Hijacked', refs: ['project:summary'] },
      ],
    };
    const res = await createApplicationPopulationService({
      uow: h.uow,
      clock: h.clock,
      application: app,
      drafter,
    }).populate(projectId);
    expect(res.suggested).toBeGreaterThanOrEqual(2); // profile name + AI relevance, both as suggestions
    expect(await answer('general.name')).toMatchObject({
      value: 'Water Maps',
      state: 'OWNER_CONFIRMED',
      suggestedUpdate: { value: 'Water' },
    });
    expect(await answer('i1.relevance')).toMatchObject({
      value: 'Our own words',
      state: 'OWNER_CONFIRMED',
      suggestedUpdate: { value: 'Helps SDG 6' },
    });
    expect(await answer('i8.open_standards')).toMatchObject({ state: 'MISSING' }); // no real citation → dropped
  });

  it('grounding drops unknown refs and questions outside the allowed set', () => {
    const ev = [{ ref: 'a', label: 'A', text: 't', kind: 'assessment_results' as const }];
    expect(
      groundDrafts(
        [
          { questionId: 'q1', value: 'x', refs: ['a', 'zz'] },
          { questionId: 'q2', value: 'y', refs: ['a'] },
        ],
        ev,
        new Set(['q1']),
      ),
    ).toEqual([
      { questionId: 'q1', value: 'x', sources: [{ kind: 'assessment_results', ref: 'a', label: 'A' }] },
    ]);
  });
});
