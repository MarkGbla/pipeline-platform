import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createGitHubService,
  createPublicDiscoveryService,
  type GitHubActivity,
  type GitHubClient,
} from '../src';
import { startHarness, type Harness } from './harness';

let h: Harness;
const live = { private: false };
let calls = 0;
const snapshot: GitHubActivity = {
  pushedAt: '2026-12-01T10:00:00Z',
  openPulls: 2,
  openIssues: 7,
  commits: [{ sha: 'abc1234', message: 'Fix the map', author: 'ada', at: '2026-12-01T10:00:00Z', url: 'u' }],
  pulls: [
    { number: 4, title: 'Add wells', state: 'merged', author: 'ada', at: '2026-12-01T09:00:00Z', url: 'u' },
  ],
  issues: [{ number: 9, title: 'Broken link', author: 'bo', at: '2026-11-30T09:00:00Z', url: 'u' }],
};
const fake = {
  getRepository: async () => ({
    id: 300,
    fullName: 'org/wells',
    defaultBranch: 'main',
    private: live.private,
    htmlUrl: '',
    headSha: null,
  }),
  getActivity: async () => {
    calls++;
    return snapshot;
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
let repoId: string;

beforeAll(async () => {
  h = await startHarness();
  const owner = await h.user('wells-owner@example.org');
  const p = await h.prisma.project.create({
    data: {
      slug: 'wells',
      name: 'Wells',
      state: 'APPROVED',
      visibility: 'PUBLIC',
      ownerUserId: owner.userId,
    },
  });
  const inst = await h.prisma.gitHubInstallation.create({
    data: { installationId: 3n, accountLogin: 'org', accountType: 'Organization' },
  });
  repoId = (
    await h.prisma.repository.create({
      data: {
        githubRepoId: 300n,
        installationRowId: inst.id,
        projectId: p.id,
        fullName: 'org/wells',
        defaultBranch: 'main',
        isPrimary: true,
      },
    })
  ).id;
}, 120_000);
afterAll(() => h?.stop());

describe('GitHub activity on the public project page', () => {
  it('a sync stores the snapshot and the public page shows it, for a public repository only', async () => {
    const pub = createPublicDiscoveryService(h);
    expect(await pub.github('wells')).toMatchObject({ activity: null, url: 'https://github.com/org/wells' });

    await github().syncRepository(repoId);
    expect(await pub.github('wells')).toMatchObject({ defaultBranch: 'main', activity: snapshot });

    // Turned private on GitHub: the next sync records it, fetches nothing, and the page stops showing the repo.
    live.private = true;
    const before = calls;
    await github().syncRepository(repoId);
    expect(calls).toBe(before);
    expect(await pub.github('wells')).toBeNull();
    live.private = false;
    await github().syncRepository(repoId);

    // A disconnected repository is hidden too, and so is the repo of a project that isn't public.
    await h.prisma.repository.update({ where: { id: repoId }, data: { connectionHealth: 'UNHEALTHY' } });
    expect(await pub.github('wells')).toBeNull();
    await h.prisma.repository.update({ where: { id: repoId }, data: { connectionHealth: 'HEALTHY' } });
    await h.prisma.project.update({ where: { slug: 'wells' }, data: { visibility: 'UNLISTED' } });
    expect(await pub.github('wells')).toBeNull();
    await h.prisma.project.update({ where: { slug: 'wells' }, data: { visibility: 'PUBLIC' } });
  });

  it('opening an issue or pull request queues one refresh per window', async () => {
    const deliver = async (id: string, event: string, payload: object) => {
      await github().receiveWebhook(JSON.stringify(payload), { signature: 'x', event, deliveryId: id });
      const d = await h.prisma.webhookDelivery.findFirstOrThrow({ where: { deliveryId: id } });
      await github().processWebhook(d.id);
    };
    const repository = { id: 300, full_name: 'org/wells', default_branch: 'main', private: false };
    const syncs = () =>
      h.prisma.outboxEvent.count({ where: { aggregateId: repoId, dedupeKey: { contains: ':activity:' } } });
    await deliver('a1', 'issues', { action: 'opened', repository, issue: { number: 1 } });
    await deliver('a2', 'pull_request', { action: 'opened', repository, pull_request: { number: 2 } });
    await deliver('a3', 'issues', { action: 'labeled', repository, issue: { number: 1 } });
    expect(await syncs()).toBe(1);
  });
});
