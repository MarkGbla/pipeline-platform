import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  canTransition,
  createFundingService,
  fundingStateMachine,
  normalizeSuggestions,
  standardSuggestions,
  type FundingAdvisor,
  type Actor,
  type AgreementDraft,
} from '../src';
import { startHarness, type Harness } from './harness';

let h: Harness;
let svc: ReturnType<typeof createFundingService>;
let approver: Actor & { kind: 'user' };
let funderAdmin: Actor & { kind: 'user' };
let owner: Actor & { kind: 'user' };
let maintainer: Actor & { kind: 'user' };
let outsider: Actor & { kind: 'user' };
let orgId: string;
let unverifiedOrgId: string;
const draft = (total: number, allocations: number[], terms = 'Grant for readiness work'): AgreementDraft => ({
  terms,
  currency: 'USD',
  totalMinor: String(total),
  milestones: allocations.map((a, i) => ({
    title: `M${i + 1}`,
    deliverables: ['x'],
    acceptanceCriteria: ['y'],
    allocationMinor: String(a),
  })),
});

beforeAll(async () => {
  h = await startHarness();
  approver = await h.user('approver@example.org');
  funderAdmin = await h.user('fadmin@example.org');
  owner = await h.user('owner@example.org');
  maintainer = await h.user('maint@example.org');
  outsider = await h.user('out@example.org');
  const org = (verificationStatus: 'VERIFIED' | 'UNVERIFIED') =>
    h.prisma.organization.create({
      data: {
        slug: `fund-${verificationStatus}`,
        name: `Fund ${verificationStatus}`,
        type: 'FUNDER',
        verificationStatus,
        memberships: {
          create: [
            { userId: approver.userId, role: 'FUNDING_APPROVER' },
            { userId: funderAdmin.userId, role: 'ADMIN' },
          ],
        },
      },
    });
  orgId = (await org('VERIFIED')).id;
  unverifiedOrgId = (await org('UNVERIFIED')).id;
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
  svc = createFundingService({ uow: h.uow, clock: h.clock, tokens: h.tokens });
}, 120_000);
afterAll(() => h?.stop());

describe('funding proposals and agreements (P3.2)', () => {
  it('state machine allows only the planned transitions', () => {
    expect(canTransition(fundingStateMachine, 'AGREED', 'ACTIVE')).toBe(true);
    expect(canTransition(fundingStateMachine, 'INTEREST', 'ACTIVE')).toBe(false);
    expect(canTransition(fundingStateMachine, 'COMPLETED', 'CANCELLED')).toBe(false);
  });

  it('only verified funders express interest', async () => {
    await expect(
      svc.expressInterest(approver, { funderOrgId: unverifiedOrgId, projectSlug: 'school' }),
    ).rejects.toMatchObject({ kind: 'FORBIDDEN' });
    await expect(
      svc.expressInterest(outsider, { funderOrgId: orgId, projectSlug: 'school' }),
    ).rejects.toMatchObject({ kind: 'FORBIDDEN' });
  });

  it('rejects allocations that do not sum to the total', async () => {
    const { id } = await svc.expressInterest(funderAdmin, { funderOrgId: orgId, projectSlug: 'school' });
    await expect(svc.propose(funderAdmin, id, draft(100_00, [50_00, 40_00]))).rejects.toMatchObject({
      code: 'funding.allocations_mismatch',
    });
    await expect(svc.propose(owner, id, draft(100_00, [100_00]))).rejects.toMatchObject({
      code: 'funding.funder_only',
    });
  });

  it('approvals of different versions cannot activate; the same version can; history is kept', async () => {
    const { id } = await svc.expressInterest(funderAdmin, {
      funderOrgId: orgId,
      projectSlug: 'school',
      notes: 'Interested',
    });
    const v1 = await svc.propose(funderAdmin, id, draft(100_00, [60_00, 40_00]));
    await expect(svc.approve(funderAdmin, id, { party: 'FUNDER', ...v1 })).rejects.toMatchObject({
      code: 'funding.approver_only',
    });
    await expect(svc.approve(maintainer, id, { party: 'OWNER', ...v1 })).rejects.toMatchObject({
      code: 'funding.approver_only',
    });
    await svc.approve(approver, id, { party: 'FUNDER', ...v1 });

    // The owner revises: the funder's v1 approval doesn't carry over.
    const v2 = await svc.revise(maintainer, id, draft(100_00, [50_00, 50_00]));
    await expect(svc.approve(owner, id, { party: 'OWNER', ...v1 })).rejects.toMatchObject({
      code: 'funding.stale_version',
    });
    await svc.approve(owner, id, { party: 'OWNER', ...v2 });
    await expect(svc.activate(owner, id)).rejects.toMatchObject({ code: 'funding.not_agreed' });

    expect(await svc.approve(approver, id, { party: 'FUNDER', ...v2 })).toEqual({ agreed: true });
    expect(await svc.activate(approver, id)).toEqual({ activeVersion: 2 });

    // Amendment: stays ACTIVE on v2 until both approve v3.
    const v3 = await svc.revise(approver, id, draft(120_00, [60_00, 60_00]));
    await svc.approve(approver, id, { party: 'FUNDER', ...v3 });
    await expect(svc.activate(approver, id)).rejects.toMatchObject({ code: 'funding.not_agreed' });
    const mid = await svc.get(owner, id);
    expect(mid.state).toBe('ACTIVE');
    expect(mid.agreements.find((a) => a.id === mid.activeAgreementId)?.version).toBe(2);
    await svc.approve(owner, id, { party: 'OWNER', ...v3 });
    expect(await svc.activate(owner, id)).toEqual({ activeVersion: 3 });

    const final = await svc.get(owner, id);
    expect(final.agreements.map((a) => a.version)).toEqual([3, 2, 1]);
    expect(final.agreements.find((a) => a.version === 1)!.approvals.map((a) => a.party)).toEqual(['FUNDER']);
    await expect(svc.get(outsider, id)).rejects.toMatchObject({ code: 'funding.not_found' });
    expect(await h.prisma.auditEvent.count({ where: { targetId: id } })).toBeGreaterThanOrEqual(9);
  });

  it('cancel needs a reason and is final', async () => {
    const { id } = await svc.expressInterest(funderAdmin, { funderOrgId: orgId, projectSlug: 'school' });
    await expect(svc.cancel(owner, id, 'no')).rejects.toMatchObject({ code: 'funding.reason_required' });
    await svc.cancel(owner, id, 'Not the right fit for us');
    await expect(svc.propose(funderAdmin, id, draft(1, [1]))).rejects.toMatchObject({
      code: 'funding.invalid_transition',
    });
  });
});

describe('Funding Agent milestone drafts (P3.3)', () => {
  const ctx = {
    projectName: 'School',
    currency: 'USD',
    total: '100.00 USD',
    gaps: [
      { ruleId: 'I2.license', indicator: '2', requirement: 'Open licensing: OSI license', gaps: [] },
      { ruleId: 'I5.docs', indicator: '5', requirement: 'Documentation: docs', gaps: [] },
      { ruleId: 'I5.install', indicator: '5', requirement: 'Documentation: install', gaps: [] },
    ],
    tasks: [{ id: 't1', title: 'Add license', state: 'OPEN', ruleIds: ['I2.license'] }],
  };

  it('turns weights into exact allocations and drops ids the project does not have', () => {
    const out = normalizeSuggestions(
      [
        {
          title: 'A',
          deliverables: [],
          acceptanceCriteria: ['x'],
          weight: 1,
          ruleIds: ['I2.license', 'I99.fake'],
          taskIds: ['t1', 'nope'],
        },
        { title: 'B', deliverables: [], acceptanceCriteria: ['y'], weight: 2, ruleIds: [], taskIds: [] },
      ],
      ctx,
      100_01n,
    );
    expect(out.reduce((a, m) => a + BigInt(m.allocationMinor), 0n)).toBe(100_01n);
    expect(out[0]).toMatchObject({ ruleIds: ['I2.license'], taskIds: ['t1'] });
  });

  it('without AI, drafts one milestone per indicator weighted by gap count', () => {
    const s = standardSuggestions(ctx);
    expect(s.map((m) => [m.ruleIds, m.weight])).toEqual([
      [['I2.license'], 1],
      [['I5.docs', 'I5.install'], 2],
    ]);
    expect(s[0]!.taskIds).toEqual(['t1']);
  });

  it('a failing agent still yields an editable draft that sums to the total; no agreement version is created', async () => {
    const failing: FundingAdvisor = { draftMilestones: () => Promise.reject(new Error('AI off')) };
    const withAgent = createFundingService({
      uow: h.uow,
      clock: h.clock,
      tokens: h.tokens,
      advisor: failing,
    });
    const { id } = await withAgent.expressInterest(funderAdmin, {
      funderOrgId: orgId,
      projectSlug: 'school',
    });
    const { draftId } = await withAgent.requestDraft(owner, id, { currency: 'USD', totalMinor: '50000' });
    expect(await withAgent.processDraft(draftId)).toBe('STANDARD');
    const d = (await withAgent.latestDraft(owner, id))!;
    expect(d.status).toBe('DONE');
    expect(d.milestones!.reduce((a, m) => a + BigInt(m.allocationMinor), 0n)).toBe(50000n);
    expect((await withAgent.get(owner, id)).agreements).toEqual([]);
  });
});
