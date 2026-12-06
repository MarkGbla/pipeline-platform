import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createAdmissionService,
  createProjectService,
  OWNER_ATTESTATION,
  type Actor,
  type EligibilityScreener,
} from '../src';
import { startHarness, type Harness } from './harness';

let h: Harness;
beforeAll(async () => {
  h = await startHarness();
  await h.prisma.sdg.create({ data: { id: 3, code: 'SDG3', title: 'Goal 3' } });
});
afterAll(() => h?.stop());

const item = { finding: 'ok', evidenceRefs: [], confidence: 'medium' as const, missingEvidence: [] };
const screener: EligibilityScreener = {
  screen: async () => ({
    report: {
      publicPurpose: item,
      sdgRelevance: item,
      maturity: item,
      openSourceIntent: item,
      ownershipSignals: item,
      harmfulUseConcerns: { ...item, concern: false },
      dpgPathway: item,
    },
  }),
};
const projects = () => createProjectService({ ...h, appUrl: 'http://app.test' });
const admission = () => createAdmissionService({ ...h, screener });
const elevated = (a: Actor & { kind: 'user' }): Actor => ({
  ...a,
  elevatedUntil: new Date(h.clock.now().getTime() + 600_000),
});

async function approved(owner: Actor & { kind: 'user' }, admin: Actor & { kind: 'user' }, name: string) {
  const p = await projects().createDraft(owner, { name });
  await projects().updateDraft(owner, p.id, p.revision, {
    summary: 'Open tool for clinics',
    problem: 'Paper records get lost',
    category: 'OPEN_SOFTWARE',
    sdgs: [{ sdgId: 3 }],
  });
  await projects().attest(owner, p.id, OWNER_ATTESTATION.version);
  await admission().submit(owner, p.id);
  await admission().processScreening(p.id);
  await admission().decide(elevated(admin), p.id, 'APPROVE', undefined);
  return p.id;
}

describe('project lifecycle', () => {
  it('deletes a never-submitted draft, keeps the audit row, and refuses non-owners', async () => {
    const owner = await h.user('lc-owner1@example.org');
    const stranger = await h.user('lc-stranger@example.org');
    const p = await projects().createDraft(owner, { name: 'Scratch Draft' });
    await expect(projects().deleteDraft(stranger, p.id)).rejects.toThrow('project.not_found');
    expect(await projects().deleteDraft(owner, p.id)).toEqual({ deleted: true });
    expect(await h.prisma.project.count({ where: { id: p.id } })).toBe(0);
    expect(await h.prisma.auditEvent.count({ where: { targetId: p.id, action: 'project.delete' } })).toBe(1);
  });

  it('refuses to delete an attested or submitted project, and maintainers cannot delete', async () => {
    const owner = await h.user('lc-owner2@example.org');
    const p = await projects().createDraft(owner, { name: 'Attested Draft' });
    await projects().attest(owner, p.id, OWNER_ATTESTATION.version);
    await expect(projects().deleteDraft(owner, p.id)).rejects.toThrow('project.not_deletable');

    const maint = await h.user('lc-maint@example.org');
    const q = await projects().createDraft(owner, { name: 'Team Draft' });
    await h.prisma.projectMembership.create({
      data: { projectId: q.id, userId: maint.userId, role: 'MAINTAINER' },
    });
    await expect(projects().deleteDraft(maint, q.id)).rejects.toThrow('project.owner_only');
  });

  it('owner archives and restores to the state it came from', async () => {
    const owner = await h.user('lc-owner3@example.org');
    const admin = await h.user('lc-admin3@example.org', ['ADMIN']);
    const id = await approved(owner, admin, 'Clinic Archive');
    expect(await projects().archive(owner, id)).toEqual({ state: 'ARCHIVED' });
    const row = await h.prisma.project.findUniqueOrThrow({ where: { id } });
    expect([row.archivedFrom, row.archivedByAdmin, row.archivedAt]).toEqual([
      'APPROVED',
      false,
      h.clock.now(),
    ]);
    await expect(projects().archive(owner, id)).rejects.toThrow(); // already archived
    expect(await projects().restore(owner, id)).toEqual({ state: 'APPROVED' });
    const back = await h.prisma.project.findUniqueOrThrow({ where: { id } });
    expect([back.state, back.archivedFrom, back.archivedAt]).toEqual(['APPROVED', null, null]);
  });

  it('cannot archive mid-screening or while funding is active', async () => {
    const owner = await h.user('lc-owner4@example.org');
    const admin = await h.user('lc-admin4@example.org', ['ADMIN']);
    const p = await projects().createDraft(owner, { name: 'Mid Screening' });
    await projects().updateDraft(owner, p.id, p.revision, {
      summary: 's',
      problem: 'p',
      category: 'OPEN_SOFTWARE',
      sdgs: [{ sdgId: 3 }],
    });
    await projects().attest(owner, p.id, OWNER_ATTESTATION.version);
    await admission().submit(owner, p.id);
    await expect(projects().archive(owner, p.id)).rejects.toThrow();

    const id = await approved(owner, admin, 'Funded Project');
    const org = await h.prisma.organization.create({
      data: { name: 'Funder', slug: 'lc-funder', type: 'FUNDER' },
    });
    await h.prisma.fundingProposal.create({
      data: { projectId: id, funderOrgId: org.id, notes: '', createdById: admin.userId, state: 'ACTIVE' },
    });
    await expect(projects().archive(owner, id)).rejects.toThrow('project.funding_active');
  });

  it("an admin's archive is only the admin's to undo", async () => {
    const owner = await h.user('lc-owner5@example.org');
    const admin = await h.user('lc-admin5@example.org', ['ADMIN']);
    const id = await approved(owner, admin, 'Moderated Project');
    await admission().moderate(elevated(admin), id, 'ARCHIVED', 'Abandoned for a year, archiving');
    await expect(projects().restore(owner, id)).rejects.toThrow('project.archived_by_admin');
    expect(await admission().moderate(elevated(admin), id, 'APPROVED', 'Owner is active again')).toEqual({
      state: 'APPROVED',
    });
    const row = await h.prisma.project.findUniqueOrThrow({ where: { id } });
    expect([row.state, row.archivedByAdmin, row.archivedFrom]).toEqual(['APPROVED', false, null]);
  });
});
