import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createAdminOverviewService } from '../src';
import { startHarness, type Harness } from './harness';

let h: Harness;
beforeAll(async () => {
  h = await startHarness();
});
afterAll(() => h?.stop());

describe('admin overview', () => {
  it('counts real records, names actors without emails, and needs a stepped-up admin', async () => {
    const owner = await h.user('owner@example.org');
    await h.prisma.user.update({ where: { id: owner.userId }, data: { name: 'Owner Name' } });
    const mk = (slug: string, state: string, extra = {}) =>
      h.prisma.project.create({
        data: { slug, name: `P ${slug}`, state: state as never, ownerUserId: owner.userId, ...extra },
      });
    const waiting = await mk('waiting', 'UNDER_REVIEW', { submittedAt: h.clock.now() });
    await h.prisma.screeningReport.create({
      data: { projectId: waiting.id, projectRevision: 0, status: 'COMPLETED', harmConcern: true },
    });
    const live = await mk('live', 'APPROVED', { approvedAt: h.clock.now() });
    await mk('draft', 'DRAFT');
    await h.prisma.assessmentRun.create({
      data: {
        projectId: live.id,
        standardVersion: '1',
        assessorVersion: '1',
        trigger: 'baseline',
        status: 'COMPLETED',
        isCurrent: true,
        metCount: 9,
        readiness: 100,
      },
    });
    await h.prisma.auditEvent.create({
      data: {
        actorKind: 'USER',
        actorUserId: owner.userId,
        action: 'project.submit',
        targetType: 'project',
        targetId: waiting.id,
      },
    });

    const svc = createAdminOverviewService({ uow: h.uow, clock: h.clock });
    const admin = await h.user('admin@example.org', ['ADMIN']);
    await expect(svc.overview(admin)).rejects.toMatchObject({ code: 'auth.step_up_required' });
    await expect(svc.overview(owner)).rejects.toMatchObject({ kind: 'FORBIDDEN' });

    const o = await svc.overview({ ...admin, elevatedUntil: new Date(h.clock.now().getTime() + 600_000) });
    expect(o.stats).toMatchObject({ inReview: 1, submittedThisWeek: 1, live: 1, approvedThisMonth: 1 });
    expect(o.readiness).toMatchObject({ scored: 1, ready: 1, average: 100 });
    expect(o.attention.harmFlags).toBe(1);
    expect(o.queue).toEqual([expect.objectContaining({ name: 'P waiting', harm: true, org: null })]);
    expect(o.recent[0]).toMatchObject({ actor: 'Owner Name', target: 'P waiting', action: 'project.submit' });
    expect(JSON.stringify(o)).not.toContain('@example.org');
  });
});
