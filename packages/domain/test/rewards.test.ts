import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createFundingService,
  createMilestoneService,
  createRewardService,
  createTaskService,
  type Actor,
} from '../src';
import { startHarness, type Harness } from './harness';

let h: Harness;
let rewards: ReturnType<typeof createRewardService>;
let owner: Actor & { kind: 'user' };
let approver: Actor & { kind: 'user' };
let admin: Actor;
let projectId: string;
let tasks: string[];
let milestoneId: string;

beforeAll(async () => {
  h = await startHarness();
  owner = await h.user('owner@example.org');
  approver = await h.user('approver@example.org');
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
        members: { create: { userId: owner.userId, role: 'OWNER' } },
      },
    })
  ).id;
  const ts = createTaskService({ uow: h.uow, clock: h.clock });
  tasks = [];
  for (const title of ['Translate docs', 'Write tests', 'Fix accessibility', 'Add CI'])
    tasks.push((await ts.create(owner, projectId, { title })).id);
  rewards = createRewardService({ uow: h.uow, clock: h.clock });

  const org = await h.prisma.organization.create({
    data: {
      slug: 'fund',
      name: 'Fund',
      type: 'FUNDER',
      verificationStatus: 'VERIFIED',
      memberships: { create: { userId: approver.userId, role: 'FUNDING_APPROVER' } },
    },
  });
  const funding = createFundingService({ uow: h.uow, clock: h.clock, tokens: h.tokens });
  const { id } = await funding.expressInterest(approver, { funderOrgId: org.id, projectSlug: 'school' });
  const v = await funding.propose(approver, id, {
    terms: 'Grant',
    currency: 'USD',
    totalMinor: '10000',
    milestones: [
      {
        title: 'Contributor rewards',
        deliverables: [],
        acceptanceCriteria: ['done'],
        allocationMinor: '10000',
      },
    ],
  });
  await funding.approve(approver, id, { party: 'FUNDER', ...v });
  await funding.approve(owner, id, { party: 'OWNER', ...v });
  await funding.activate(owner, id);
  milestoneId = (await createMilestoneService({ uow: h.uow }).list(owner, id))[0]!.id;
}, 120_000);
afterAll(() => h?.stop());

describe('sponsorship flag and reward commitments (P3.5)', () => {
  it('with the flag off, the owner cannot create an owner-sponsored commitment', async () => {
    await expect(
      rewards.propose(owner, tasks[0]!, { source: 'OWNER_SPONSORED', amountMinor: '100', currency: 'USD' }),
    ).rejects.toMatchObject({
      code: 'sponsorship.disabled',
    });
    await expect(
      rewards.setSponsorBudget(owner, projectId, { currency: 'USD', amountMinor: '5000' }),
    ).rejects.toMatchObject({ code: 'sponsorship.disabled' });
  });

  it('only a stepped-up admin turns it on, with a reason; then the budget caps commitments', async () => {
    await expect(
      rewards.setSponsorship(owner, projectId, true, 'Please enable it for us'),
    ).rejects.toMatchObject({ kind: 'FORBIDDEN' });
    await rewards.setSponsorship(admin, projectId, true, 'Owner agreed to sponsor tasks');
    await rewards.setSponsorBudget(owner, projectId, { currency: 'USD', amountMinor: '5000' });
    const { id } = await rewards.propose(owner, tasks[0]!, {
      source: 'OWNER_SPONSORED',
      amountMinor: '3000',
      currency: 'USD',
    });
    await expect(
      rewards.propose(owner, tasks[0]!, { source: 'OWNER_SPONSORED', amountMinor: '100', currency: 'USD' }),
    ).rejects.toMatchObject({
      code: 'reward.task_has_commitment',
    });
    await expect(
      rewards.propose(owner, tasks[1]!, { source: 'OWNER_SPONSORED', amountMinor: '2001', currency: 'USD' }),
    ).rejects.toMatchObject({
      code: 'reward.over_budget',
    });
    await expect(
      rewards.setSponsorBudget(owner, projectId, { currency: 'USD', amountMinor: '2999' }),
    ).rejects.toMatchObject({
      code: 'reward.budget_below_committed',
    });
    expect(await rewards.commit(owner, id)).toMatchObject({
      state: 'COMMITTED',
      label: 'Funding commitment, not a payment.',
    });
  });

  it('concurrent commitments cannot exceed the budget', async () => {
    // 2000 left: two 1500 requests at once → exactly one succeeds.
    const results = await Promise.allSettled([
      rewards.propose(owner, tasks[1]!, { source: 'OWNER_SPONSORED', amountMinor: '1500', currency: 'USD' }),
      rewards.propose(owner, tasks[2]!, { source: 'OWNER_SPONSORED', amountMinor: '1500', currency: 'USD' }),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect((await rewards.overview(owner, projectId)).sponsorship.committedMinor).toBe('4500');
  });

  it('agreement reserve: capped by the milestone allocation and committed by the funder approver', async () => {
    await expect(
      rewards.propose(owner, tasks[3]!, {
        source: 'AGREEMENT_RESERVE',
        amountMinor: '10001',
        currency: 'USD',
        milestoneId,
      }),
    ).rejects.toMatchObject({ code: 'reward.over_budget' });
    const { id } = await rewards.propose(owner, tasks[3]!, {
      source: 'AGREEMENT_RESERVE',
      amountMinor: '10000',
      currency: 'USD',
      milestoneId,
    });
    await expect(rewards.commit(owner, id)).rejects.toMatchObject({ code: 'reward.funder_only' });
    await rewards.commit(approver, id);
    await rewards.recordExternal(owner, id, 'Paid by bank transfer ref 123');
    expect((await rewards.overview(owner, projectId)).commitments.find((c) => c.id === id)!.state).toBe(
      'EXTERNALLY_RECORDED',
    );
  });
});
