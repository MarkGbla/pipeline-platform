import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createApplicationService,
  createExternalApplicationService,
  isRegistryUrl,
  type Actor,
} from '../src';
import { startHarness, type Harness } from './harness';

let h: Harness;
let ext: ReturnType<typeof createExternalApplicationService>;
let owner: Actor & { kind: 'user' };
let maintainer: Actor & { kind: 'user' };
let admin: Actor;
let projectId: string;
const entry = 'https://www.digitalpublicgoods.net/r/school';

beforeAll(async () => {
  h = await startHarness();
  owner = await h.user('owner@example.org');
  maintainer = await h.user('maint@example.org');
  admin = {
    ...(await h.user('admin@example.org', ['ADMIN'])),
    elevatedUntil: new Date(h.clock.now().getTime() + 3600_000),
  };
  projectId = (
    await h.prisma.project.create({
      data: {
        slug: 'school',
        name: 'School',
        summary: 's',
        problem: 'p',
        state: 'APPROVED',
        ownerUserId: owner.userId,
        members: {
          create: [
            { userId: owner.userId, role: 'OWNER' },
            { userId: maintainer.userId, role: 'MAINTAINER' },
          ],
        },
      },
    })
  ).id;
  const application = createApplicationService({ uow: h.uow, clock: h.clock });
  ext = createExternalApplicationService({ uow: h.uow, clock: h.clock, application });
  await application.confirmAnswer(owner, projectId, 'general.name', 'School');
  await application.editAnswer(owner, projectId, 'general.website', ['https://school.example']);
}, 120_000);
afterAll(() => h?.stop());

describe('export and external status (P3.8)', () => {
  it('exports md, txt and json completely, owner only', async () => {
    await expect(ext.export(maintainer, projectId, 'md')).rejects.toMatchObject({
      code: 'application.owner_only',
    });
    const md = await ext.export(owner, projectId, 'md');
    expect(md.filename).toBe('school-dpg-application.md');
    expect(md.content).toContain('### Solution name *\nSchool\n_OWNER_CONFIRMED');
    expect(md.content).toContain('- https://school.example');
    expect(md.content).toContain('submits nothing');
    expect((await ext.export(owner, projectId, 'txt')).content).toContain('== General information ==');
    const json = JSON.parse((await ext.export(owner, projectId, 'json')).content) as {
      answers: { questionId: string }[];
    };
    const app = await createApplicationService({ uow: h.uow, clock: h.clock }).get(owner, projectId);
    expect(json.answers.map((a) => a.questionId)).toEqual(
      app.questions.filter((q) => q.asked).map((q) => q.id),
    );
  });

  it('recognition shows only after an admin verifies a registry URL', async () => {
    expect(isRegistryUrl('https://evil.example/digitalpublicgoods.net')).toBe(false);
    await expect(
      ext.setStatus(owner, projectId, {
        state: 'RECOGNIZED_PENDING_VERIFICATION',
        submittedOn: new Date('2026-10-01'),
      }),
    ).rejects.toMatchObject({ code: 'application.registry_url_required' });
    await ext.setStatus(owner, projectId, {
      state: 'RECOGNIZED_PENDING_VERIFICATION',
      submittedOn: new Date('2026-10-01'),
      registryUrl: entry,
    });
    expect(await ext.recognition('school')).toBeNull(); // self-reported is not recognized
    await expect(ext.verify(owner, projectId, entry)).rejects.toMatchObject({ kind: 'FORBIDDEN' });
    expect((await ext.queue(admin)).map((s) => s.projectId)).toEqual([projectId]);
    await ext.verify(admin, projectId, entry);
    expect(await ext.recognition('school')).toMatchObject({ url: entry });
    expect(await ext.queue(admin)).toEqual([]);
    expect(
      await h.prisma.auditEvent.count({ where: { action: 'registry.verify', targetId: projectId } }),
    ).toBe(1);

    // A later status that isn't "recognized" drops the badge.
    await ext.setStatus(owner, projectId, { state: 'IN_REVIEW', submittedOn: new Date('2026-10-01') });
    expect(await ext.recognition('school')).toBeNull();
  });
});
