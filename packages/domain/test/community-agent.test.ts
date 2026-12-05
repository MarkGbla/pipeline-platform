import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPrivacyService, createTaskDiscoveryService, type Actor, type MatchExplainer } from '../src';
import { startHarness, type Harness } from './harness';

let h: Harness;
let dev: Actor & { kind: 'user' };
let taskA: string;
let taskB: string;

beforeAll(async () => {
  h = await startHarness();
  await h.prisma.sdg.create({ data: { id: 4, code: 'SDG4', title: 'Education' } });
  const owner = await h.user('owner@example.org');
  dev = await h.user('dev@example.org');
  await h.prisma.contributorProfile.create({
    data: { userId: dev.userId, handle: 'dev', skills: ['typescript'], sdgInterests: [4], experience: 'NEW' },
  });
  const p = await h.prisma.project.create({
    data: {
      slug: 'school',
      name: 'School',
      state: 'APPROVED',
      visibility: 'PUBLIC',
      ownerUserId: owner.userId,
      sdgs: { create: { sdgId: 4 } },
    },
  });
  const mk = (title: string) =>
    h.prisma.task.create({
      data: {
        projectId: p.id,
        title,
        state: 'OPEN',
        source: 'MAINTAINER',
        skills: ['typescript'],
        complexity: 1,
      },
    });
  taskA = (await mk('Add types')).id;
  taskB = (await mk('Fix build')).id;
}, 120_000);
afterAll(() => h?.stop());

const explainer = (impl: MatchExplainer['explain']): MatchExplainer => ({ explain: impl });

describe('Community Agent (P2.6)', () => {
  it('requests explanations at most once per contributor per day', async () => {
    const s = createTaskDiscoveryService({ uow: h.uow, clock: h.clock });
    expect(await s.requestExplanations(dev)).toBe(true);
    expect(await s.requestExplanations(dev)).toBe(false);
    h.advance(86400_000);
    expect(await s.requestExplanations(dev)).toBe(true);
  });

  it('stores grounded explanations only: unknown tasks dropped, text trimmed; scores and order unchanged', async () => {
    let seen: Parameters<MatchExplainer['explain']>[0] | undefined;
    const s = createTaskDiscoveryService({
      uow: h.uow,
      clock: h.clock,
      explainer: explainer(async (input) => {
        seen = input;
        return [
          { taskId: taskA, text: `  You know TypeScript and care about education.${'x'.repeat(400)}` },
          { taskId: 'not-a-task', text: 'Injected' },
          { taskId: taskA, text: 'duplicate' },
        ];
      }),
    });
    const before = await s.recommended(dev);
    expect(await s.explainMatches(dev.userId)).toEqual({ explained: 1 });
    expect(seen!.matches.map((m) => m.reasons)[0]).toEqual(
      expect.arrayContaining(['TypeScript', 'SDG 4 interest']),
    );
    const after = await s.recommended(dev);
    expect(after.map((m) => [m.task.id, m.score])).toEqual(before.map((m) => [m.task.id, m.score]));
    const a = after.find((m) => m.task.id === taskA)!;
    expect(a.aiExplanation).toMatch(/^You know TypeScript/);
    expect(a.aiExplanation!.length).toBeLessThanOrEqual(300);
    expect(a.explanation).toMatch(/^Matched because:/);
    expect(after.find((m) => m.task.id === taskB)!.aiExplanation).toBeNull();
  });

  it('keeps the previous text when AI is off or fails, and works without an explainer', async () => {
    const s = createTaskDiscoveryService({
      uow: h.uow,
      clock: h.clock,
      explainer: explainer(async () => {
        throw new Error('agent "community-matching" is turned off');
      }),
    });
    expect(await s.explainMatches(dev.userId)).toEqual({ explained: 0 });
    expect((await s.recommended(dev)).find((m) => m.task.id === taskA)!.aiExplanation).not.toBeNull();
    expect(await createTaskDiscoveryService({ uow: h.uow }).explainMatches(dev.userId)).toEqual({
      explained: 0,
    });
  });

  it('explanations are in the personal-data export and removed on deletion', async () => {
    const privacy = createPrivacyService({ uow: h.uow, clock: h.clock });
    const bundle = (await privacy.exportMine(dev)) as unknown as { matchExplanations: unknown[] };
    expect(bundle.matchExplanations).toHaveLength(1);
    await h.uow.run((r) => r.privacy.anonymizeUser(dev.userId, h.clock.now()));
    expect(await h.prisma.matchExplanation.count({ where: { userId: dev.userId } })).toBe(0);
  });
});
