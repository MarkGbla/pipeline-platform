import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  ASSISTANT_REQUESTED,
  createAssessmentService,
  createAssistantService,
  type Actor,
  type ProjectAssistant,
} from '../src';
import { startHarness, type Harness } from './harness';

let h: Harness;
let projectId: string;
let owner: Actor;
let stranger: Actor;
let seen: Parameters<ProjectAssistant['answer']>[0] | undefined;

const fake: ProjectAssistant = {
  answer: async (input) => {
    seen = input;
    return {
      facts: [{ text: 'No license file was found.', refs: ['I2.license_file_present', 'made-up-ref'] }],
      recommendations: ['Add a LICENSE file.'],
      proposedTasks: [
        {
          title: 'Add an OSI-approved license',
          description: 'Pick and add a license.',
          ruleId: 'I2.license_file_present',
        },
      ],
    };
  },
};

beforeAll(async () => {
  h = await startHarness();
  await h.prisma.sdg.create({ data: { id: 4, code: 'SDG4', title: 'Education' } });
  owner = await h.user('owner@example.org');
  stranger = await h.user('stranger@example.org');
  const uid = (owner as { userId: string }).userId;
  const p = await h.prisma.project.create({
    data: {
      slug: 'school',
      name: 'School',
      summary: 'Open school records',
      problem: 'Paper records',
      state: 'APPROVED',
      ownerUserId: uid,
      sdgs: { create: { sdgId: 4 } },
      members: { create: { userId: uid, role: 'OWNER' } },
    },
  });
  projectId = p.id;
  const assessment = createAssessmentService({ uow: h.uow, clock: h.clock });
  await assessment.execute((await assessment.requestSystemRun(projectId, 'baseline', 'approved'))!);
}, 120_000);
afterAll(() => h?.stop());

describe('project assistant (P2.8)', () => {
  const svc = () => createAssistantService({ uow: h.uow, clock: h.clock, assistant: fake });

  it('answers from the project data and drops refs that do not exist', async () => {
    const { messageId } = await svc().ask(owner, projectId, 'What should we fix first?');
    expect(await h.prisma.outboxEvent.count({ where: { type: ASSISTANT_REQUESTED } })).toBe(1);
    expect(await svc().process(messageId)).toBe('done');
    expect(seen?.question).toBe('What should we fix first?');
    expect(seen?.context.rules.some((r) => r.ruleId === 'I2.license_file_present')).toBe(true);
    const { messages } = await svc().thread(owner, projectId);
    expect(messages.map((m) => m.role)).toEqual(['USER', 'ASSISTANT']);
    expect((messages[1]!.content as { facts: { refs: string[] }[] }).facts[0]!.refs).toEqual([
      'I2.license_file_present',
    ]);
    expect(await svc().process(messageId)).toBe('skipped'); // already answered
  });

  it('is private to the project team', async () => {
    await expect(svc().ask(stranger, projectId, 'Tell me secrets')).rejects.toMatchObject({
      code: 'project.not_found',
    });
    await expect(svc().thread(stranger, projectId)).rejects.toMatchObject({ code: 'project.not_found' });
  });

  it('adds a proposed task only when the maintainer confirms, once', async () => {
    const reply = (await svc().thread(owner, projectId)).messages[1]!;
    const { taskId } = await svc().proposeTask(owner, projectId, reply.id, 0);
    expect(await h.prisma.task.findUniqueOrThrow({ where: { id: taskId } })).toMatchObject({
      state: 'PROPOSED',
      source: 'AI',
    });
    await expect(svc().proposeTask(owner, projectId, reply.id, 0)).rejects.toMatchObject({
      code: 'task.duplicate',
    });
  });

  it('rate limits questions and purges expired messages', async () => {
    for (let i = 0; i < 19; i++) await svc().ask(owner, projectId, `question ${i}`);
    await expect(svc().ask(owner, projectId, 'one too many')).rejects.toMatchObject({
      code: 'rate_limited.assistant',
    });
    h.advance(91 * 86400_000);
    expect((await svc().purgeExpired()).count).toBeGreaterThan(0);
    expect((await svc().thread(owner, projectId)).messages).toEqual([]);
  });
});
