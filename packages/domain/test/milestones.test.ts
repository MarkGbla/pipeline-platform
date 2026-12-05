import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createFundingService, createMilestoneService, type Actor, type EvidenceReviewer } from '../src';
import { startHarness, type Harness } from './harness';

let h: Harness;
let funding: ReturnType<typeof createFundingService>;
let ms: ReturnType<typeof createMilestoneService>;
let approver: Actor & { kind: 'user' };
let funderAdmin: Actor & { kind: 'user' };
let owner: Actor & { kind: 'user' };
let maintainer: Actor & { kind: 'user' };
let proposalId: string;
const reviewer: EvidenceReviewer = {
  reviewEvidence: async () => ({
    recommendation: 'approve',
    rationale: 'Docs are published',
    criteria: [{ criterion: 'docs', met: 'yes', note: '' }],
  }),
};

beforeAll(async () => {
  h = await startHarness();
  approver = await h.user('approver@example.org');
  funderAdmin = await h.user('fadmin@example.org');
  owner = await h.user('owner@example.org');
  maintainer = await h.user('maint@example.org');
  const org = await h.prisma.organization.create({
    data: {
      slug: 'fund',
      name: 'Fund',
      type: 'FUNDER',
      verificationStatus: 'VERIFIED',
      memberships: {
        create: [
          { userId: approver.userId, role: 'FUNDING_APPROVER' },
          { userId: funderAdmin.userId, role: 'ADMIN' },
        ],
      },
    },
  });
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
  });
  funding = createFundingService({ uow: h.uow, clock: h.clock, tokens: h.tokens });
  ms = createMilestoneService({ uow: h.uow, reviewer });
  proposalId = (await funding.expressInterest(funderAdmin, { funderOrgId: org.id, projectSlug: 'school' }))
    .id;
  const v = await funding.propose(funderAdmin, proposalId, {
    terms: 'Grant',
    currency: 'USD',
    totalMinor: '100000',
    milestones: [
      {
        title: 'Docs',
        deliverables: ['docs site'],
        acceptanceCriteria: ['docs published'],
        allocationMinor: '40000',
        public: true,
      },
      { title: 'Private work', deliverables: [], acceptanceCriteria: ['done'], allocationMinor: '60000' },
    ],
  });
  await funding.approve(approver, proposalId, { party: 'FUNDER', ...v });
  await funding.approve(owner, proposalId, { party: 'OWNER', ...v });
  await funding.activate(owner, proposalId);
}, 120_000);
afterAll(() => h?.stop());

describe('milestones, evidence and review (P3.4)', () => {
  it('activation materializes milestones from the agreement', async () => {
    const list = await ms.list(owner, proposalId);
    expect(list.map((m) => [m.title, m.allocationMinor, m.state, m.paymentStatus])).toEqual([
      ['Docs', '40000', 'PLANNED', 'NONE'],
      ['Private work', '60000', 'PLANNED', 'NONE'],
    ]);
  });

  it('team submits evidence, the agent recommends, only a funder approver decides', async () => {
    const [docs] = await ms.list(owner, proposalId);
    await expect(ms.start(funderAdmin, docs!.id)).rejects.toMatchObject({
      code: 'milestone.owner_side_only',
    });
    await ms.start(maintainer, docs!.id);
    await expect(
      ms.submitEvidence(maintainer, docs!.id, { note: 'done', links: [], contributionIds: [] }),
    ).rejects.toMatchObject({
      code: 'milestone.evidence_required',
    });
    const { evidenceId } = await ms.submitEvidence(maintainer, docs!.id, {
      note: 'Docs are live',
      links: ['https://docs.example'],
      contributionIds: [],
    });
    expect(await ms.processEvidence(evidenceId)).toBe('reviewed');

    const m = (await ms.list(owner, proposalId))[0]!;
    expect(m.state).toBe('UNDER_REVIEW');
    expect(m.evidence[0]!.aiReview).toMatchObject({ recommendation: 'approve' });
    // The AI recommendation is not a decision; neither the team nor a funder admin can approve.
    await expect(
      ms.review(owner, m.id, { decision: 'APPROVED', rationale: 'Looks good to me' }),
    ).rejects.toMatchObject({
      code: 'milestone.funder_reviewer_only',
    });
    await expect(
      ms.review(funderAdmin, m.id, { decision: 'APPROVED', rationale: 'Looks good to me' }),
    ).rejects.toMatchObject({
      code: 'milestone.funder_reviewer_only',
    });
    await ms.review(approver, m.id, { decision: 'APPROVED', rationale: 'Docs site checked' });
    const after = (await ms.list(owner, proposalId))[0]!;
    expect(after).toMatchObject({ state: 'APPROVED', paymentStatus: 'NONE' }); // approval is not payment
    expect(after.reviews[0]).toMatchObject({ aiShown: true, decision: 'APPROVED' });
  });

  it('external disbursements: no more than the allocation, confirmed or disputed by the owner', async () => {
    const [docs] = await ms.list(owner, proposalId);
    await expect(
      ms.recordDisbursement(approver, docs!.id, {
        amountMinor: '40001',
        paidOn: new Date('2026-12-01'),
        reference: 'TX1',
      }),
    ).rejects.toMatchObject({
      code: 'milestone.over_allocation',
    });
    const { id } = await ms.recordDisbursement(funderAdmin, docs!.id, {
      amountMinor: '40000',
      paidOn: new Date('2026-12-01'),
      reference: 'TX1',
    });
    await expect(ms.respondDisbursement(maintainer, id, { confirm: true })).rejects.toMatchObject({
      code: 'milestone.owner_only',
    });
    await expect(ms.respondDisbursement(owner, id, { confirm: false })).rejects.toMatchObject({
      code: 'disbursement.note_required',
    });
    expect(await ms.respondDisbursement(owner, id, { confirm: true })).toEqual({
      state: 'CONFIRMED_BY_RECIPIENT',
    });
    expect((await ms.list(owner, proposalId))[0]!.paymentStatus).toBe('CONFIRMED_BY_RECIPIENT');
  });

  it('public profile shows only shareable milestone titles and states; all approved completes the agreement', async () => {
    expect(await ms.publicMilestones('school')).toEqual([
      expect.objectContaining({ title: 'Docs', state: 'APPROVED' }),
    ]);
    expect(Object.keys((await ms.publicMilestones('school'))[0]!)).toEqual(['id', 'title', 'state']);

    const second = (await ms.list(owner, proposalId))[1]!;
    await ms.start(owner, second.id);
    const { evidenceId } = await ms.submitEvidence(owner, second.id, {
      note: 'Done',
      links: ['https://x.example'],
      contributionIds: [],
    });
    await ms.processEvidence(evidenceId);
    await ms.review(approver, second.id, { decision: 'APPROVED', rationale: 'Checked the work' });
    expect((await funding.get(owner, proposalId)).state).toBe('COMPLETED');
    // Payments can still be recorded and confirmed after completion.
    const { id } = await ms.recordDisbursement(approver, second.id, {
      amountMinor: '60000',
      paidOn: new Date('2026-12-05'),
      reference: 'TX2',
    });
    expect(await ms.respondDisbursement(owner, id, { confirm: false, note: 'Not received yet' })).toEqual({
      state: 'DISPUTED',
    });
  });
});
