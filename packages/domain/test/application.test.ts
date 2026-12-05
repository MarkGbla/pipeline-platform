import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApplicationService, type Actor, type SourceRef } from '../src';
import { startHarness, type Harness } from './harness';

let h: Harness;
let app: ReturnType<typeof createApplicationService>;
let owner: Actor & { kind: 'user' };
let outsider: Actor & { kind: 'user' };
let projectId: string;
const src: SourceRef[] = [{ kind: 'project_profile', ref: 'project:name', label: 'Project name' }];
const answer = async (q: string) =>
  (await app.get(owner, projectId)).questions.find((x) => x.id === q)!.answer;

beforeAll(async () => {
  h = await startHarness();
  owner = await h.user('owner@example.org');
  outsider = await h.user('out@example.org');
  projectId = (
    await h.prisma.project.create({
      data: {
        slug: 'school',
        name: 'School',
        summary: 's',
        problem: 'p',
        state: 'APPROVED',
        ownerUserId: owner.userId,
        members: { create: { userId: owner.userId, role: 'OWNER' } },
      },
    })
  ).id;
  app = createApplicationService({ uow: h.uow, clock: h.clock });
}, 120_000);
afterAll(() => h?.stop());

describe('application form model (P3.6)', () => {
  it('starts with every question MISSING and flags required ones', async () => {
    const a = await app.get(owner, projectId);
    expect(a.questions.every((q) => q.answer.state === 'MISSING')).toBe(true);
    expect(a.check.complete).toBe(false);
    expect(a.check.issues.some((i) => i.questionId === 'general.name' && i.kind === 'missing_required')).toBe(
      true,
    );
    // Conditional questions are not asked until their condition holds.
    expect(a.questions.find((q) => q.id === 'i3.redistribution')!.asked).toBe(false);
    await expect(app.get(outsider, projectId)).rejects.toMatchObject({ code: 'project.not_found' });
  });

  it('agents fill MISSING and AI_DRAFT answers, but only suggest on owner-touched ones', async () => {
    expect(
      await app.propose(projectId, [{ questionId: 'general.name', value: 'School', sources: src }]),
    ).toMatchObject({ drafted: 1 });
    expect(await answer('general.name')).toMatchObject({ value: 'School', state: 'AI_DRAFT', sources: src });
    // Still AI_DRAFT → an agent can refresh it.
    await app.propose(projectId, [{ questionId: 'general.name', value: 'School App', sources: src }]);
    expect((await answer('general.name')).value).toBe('School App');

    const { revision } = await app.confirmAnswer(owner, projectId, 'general.name', undefined);
    expect(
      await app.propose(projectId, [{ questionId: 'general.name', value: 'Something else', sources: src }]),
    ).toMatchObject({ suggested: 1 });
    const a = await answer('general.name');
    expect(a).toMatchObject({ value: 'School App', state: 'OWNER_CONFIRMED', revision });
    expect(a.suggestedUpdate).toMatchObject({ value: 'Something else' });
    expect((await app.get(owner, projectId)).check.issues).toContainEqual({
      questionId: 'general.name',
      kind: 'suggestion_pending',
    });
  });

  it('a confirmed answer is never silently replaced, even when writes race', async () => {
    await app.editAnswer(owner, projectId, 'general.aliases', 'Mine');
    await Promise.all(
      Array.from({ length: 5 }, (_, i) =>
        app.propose(projectId, [{ questionId: 'general.aliases', value: `Agent ${i}`, sources: src }]),
      ),
    );
    expect(await answer('general.aliases')).toMatchObject({ value: 'Mine', state: 'OWNER_EDITED' });
  });

  it('accept and reject suggestions; stale edits conflict; bad values are refused', async () => {
    await app.acceptSuggestion(owner, projectId, 'general.name');
    expect(await answer('general.name')).toMatchObject({
      value: 'Something else',
      state: 'OWNER_EDITED',
      suggestedUpdate: null,
    });
    await expect(app.rejectSuggestion(owner, projectId, 'general.name')).rejects.toMatchObject({
      code: 'application.no_suggestion',
    });

    const { revision } = await answer('general.name');
    await expect(app.editAnswer(owner, projectId, 'general.name', 'X', revision - 1)).rejects.toMatchObject({
      code: 'application.changed',
    });
    await expect(
      app.editAnswer(owner, projectId, 'general.category', ['not_a_category']),
    ).rejects.toMatchObject({ code: 'assessment.invalid_option' });
    // Agents can't store values that don't fit the question either.
    expect(
      await app.propose(projectId, [
        { questionId: 'general.category', value: 'open_software', sources: src },
      ]),
    ).toMatchObject({ skipped: 1 });
    expect((await app.history(owner, projectId, 'general.name')).map((r) => r.state)).toContain('AI_DRAFT');
  });
});
