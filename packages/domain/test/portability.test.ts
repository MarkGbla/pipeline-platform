import { DATASETS } from '@pipeline/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createExportService, toCsv, type Actor } from '../src';
import { startHarness, type Harness } from './harness';

let h: Harness;
let exp: ReturnType<typeof createExportService>;
let owner: Actor & { kind: 'user' };
let maintainer: Actor & { kind: 'user' };
let projectId: string;

beforeAll(async () => {
  h = await startHarness();
  await h.prisma.sdg.create({ data: { id: 4, code: 'SDG4', title: 'Education' } });
  owner = await h.user('owner@example.org');
  maintainer = await h.user('maint@example.org');
  const mk = (slug: string, state: 'APPROVED' | 'DRAFT', visibility: 'PUBLIC' | 'UNLISTED' = 'PUBLIC') =>
    h.prisma.project.create({
      data: {
        slug,
        name: slug,
        summary: 's',
        problem: 'private problem text',
        state,
        visibility,
        ownerUserId: owner.userId,
        sdgs: { create: { sdgId: 4 } },
        members: {
          create: [
            { userId: owner.userId, role: 'OWNER' },
            { userId: maintainer.userId, role: 'MAINTAINER' },
          ],
        },
      },
    });
  projectId = (await mk('school', 'APPROVED')).id;
  await mk('draft', 'DRAFT');
  await mk('hidden', 'APPROVED', 'UNLISTED');
  await h.prisma.task.create({
    data: { projectId, title: 'Add docs', state: 'OPEN', source: 'MAINTAINER', skills: ['docs'] },
  });
  await h.prisma.task.create({ data: { projectId, title: 'Secret plan', state: 'PROPOSED', source: 'AI' } });
  exp = createExportService({ uow: h.uow, clock: h.clock, appUrl: 'https://pipeline.test/' });
}, 120_000);
afterAll(() => h?.stop());

describe('data portability (P4.4)', () => {
  it('open datasets contain only public projects and open tasks, matching the published schemas', async () => {
    const projects = await exp.dataset('projects');
    expect(projects.map((p) => p.slug)).toEqual(['school']);
    expect(DATASETS.projects.array().safeParse(projects).success).toBe(true);
    expect(JSON.stringify(projects)).not.toContain('private problem text');
    const tasks = await exp.dataset('tasks');
    expect(tasks.map((t) => t.title)).toEqual(['Add docs']);
    expect(DATASETS.tasks.array().safeParse(tasks).success).toBe(true);
    expect(DATASETS.assessments.array().safeParse(await exp.dataset('assessments')).success).toBe(true);
  });

  it('the project export lists showcase images with owner download links, never storage keys', async () => {
    await h.prisma.project.update({ where: { id: projectId }, data: { demoVideoUrl: 'https://youtu.be/x' } });
    const m = await h.prisma.projectMedia.create({
      data: {
        projectId,
        key: 'projects/secret-key.webp',
        caption: 'Home',
        width: 800,
        height: 600,
        bytes: 9,
      },
    });
    const b = (await exp.projectExport(owner, projectId)) as unknown as { showcase: unknown };
    expect(b.showcase).toEqual({
      demoVideoUrl: 'https://youtu.be/x',
      media: [
        expect.objectContaining({
          id: m.id,
          caption: 'Home',
          contentType: 'image/webp',
          url: `https://pipeline.test/api/v1/projects/${projectId}/media/${m.id}`,
        }),
      ],
    });
    expect(JSON.stringify(b)).not.toContain('secret-key');
    await h.prisma.projectMedia.delete({ where: { id: m.id } });
    await h.prisma.project.update({ where: { id: projectId }, data: { demoVideoUrl: null } });
  });

  it('CSV quotes, joins arrays and neutralizes formulas', () => {
    expect(toCsv([{ a: 'x,y', b: ['1', '2'], c: '=HYPERLINK("evil")', d: null }])).toBe(
      'a,b,c,d\r\n"x,y",1;2,"\'=HYPERLINK(""evil"")",\r\n',
    );
  });

  it('the full project export is for the owner only and holds no emails', async () => {
    await expect(exp.projectExport(maintainer, projectId)).rejects.toMatchObject({
      code: 'export.owner_only',
    });
    const b = (await exp.projectExport(owner, projectId)) as unknown as {
      project: { slug: string; tasks: unknown[] };
      showcase: unknown;
    };
    expect(b.project.slug).toBe('school');
    expect(b.showcase).toEqual({ demoVideoUrl: null, media: [] });
    expect(b.project.tasks).toHaveLength(2);
    expect(JSON.stringify(b)).not.toMatch(/@example\.org/);
  });
});
