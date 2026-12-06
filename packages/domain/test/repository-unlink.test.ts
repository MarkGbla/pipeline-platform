import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createGitHubService, createProjectService, OWNER_ATTESTATION, type GitHubClient } from '../src';
import { startHarness, type Harness } from './harness';

let h: Harness;
beforeAll(async () => {
  h = await startHarness();
  await h.prisma.sdg.create({ data: { id: 3, code: 'SDG3', title: 'Goal 3' } });
});
afterAll(() => h?.stop());

const github = () =>
  createGitHubService({
    uow: h.uow,
    clock: h.clock,
    github: {} as GitHubClient,
    signer: { sign: () => '', verify: () => null },
    verifier: { verify: () => true },
  });

describe('disconnecting a repository', () => {
  it('is refused from submission until the review decision, and allowed again after', async () => {
    const owner = await h.user('unlink-owner@example.org');
    const projects = createProjectService({ ...h, appUrl: 'http://app.test' });
    const p = await projects.createDraft(owner, { name: 'Clinic Records' });
    const inst = await h.prisma.gitHubInstallation.create({
      data: { installationId: 71n, accountLogin: 'org', accountType: 'Organization' },
    });
    const repo = await h.prisma.repository.create({
      data: {
        githubRepoId: 7100n,
        installationRowId: inst.id,
        projectId: p.id,
        fullName: 'org/clinic',
        defaultBranch: 'main',
        isPrimary: true,
      },
    });
    await projects.attest(owner, p.id, OWNER_ATTESTATION.version);

    for (const state of ['SUBMITTED', 'SCREENING', 'UNDER_REVIEW'] as const) {
      await h.prisma.project.update({ where: { id: p.id }, data: { state } });
      await expect(github().unlink(owner, p.id, repo.id)).rejects.toThrow('repository.locked_in_review');
    }
    expect(await h.prisma.repository.count({ where: { id: repo.id } })).toBe(1);

    await h.prisma.project.update({ where: { id: p.id }, data: { state: 'APPROVED' } });
    await github().unlink(owner, p.id, repo.id);
    expect(await h.prisma.repository.count({ where: { id: repo.id } })).toBe(0);
  });
});
