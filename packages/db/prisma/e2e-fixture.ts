import 'dotenv/config';
import { randomBytes } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { createPrismaClient } from '../src/client';

/**
 * P4.2: data and signed-in sessions for the end-to-end accessibility scan of every page.
 * Test-only: refuses anything but a local database, and writes the session tokens to a gitignored file.
 */
const url = process.env.MIGRATE_DATABASE_URL ?? process.env.DATABASE_URL ?? '';
if (process.env.NODE_ENV === 'production' || !/@(localhost|127\.0\.0\.1)[:/]/.test(url))
  throw new Error('e2e fixture: local databases only');
const out = process.argv[2];
if (!out) throw new Error('usage: e2e-fixture <output.json>');
const prisma = createPrismaClient(url);
const week = new Date(Date.now() + 7 * 864e5);

async function user(email: string, handle: string, roles: ('ADMIN' | 'MODERATOR')[] = [], elevated = false) {
  const u = await prisma.user.upsert({
    where: { email },
    create: { email, emailVerified: new Date(), name: handle },
    update: {},
  });
  for (const role of roles)
    await prisma.platformAdmin.upsert({
      where: { userId: u.id },
      create: { userId: u.id, role, grantReason: 'e2e fixture' },
      update: { role, revokedAt: null },
    });
  const token = randomBytes(24).toString('hex');
  await prisma.session.create({
    data: {
      userId: u.id,
      sessionToken: token,
      expires: week,
      elevatedUntil: elevated ? new Date(Date.now() + 3600_000) : null,
    },
  });
  return { id: u.id, token };
}

const owner = await user('owner@e2e.test', 'owner');
const funder = await user('funder@e2e.test', 'funder');
const admin = await user('admin@e2e.test', 'admin', ['ADMIN'], true);
// A public contributor portfolio, so /contributors/:handle is covered by the accessibility scan.
await prisma.contributorProfile.upsert({
  where: { userId: owner.id },
  create: {
    userId: owner.id,
    handle: 'e2e-owner',
    headline: 'Maps and data',
    skills: ['typescript'],
    sdgInterests: [6],
    experience: 'SOME',
    publicFields: ['name', 'headline', 'skills', 'sdgInterests', 'projects'],
  },
  update: {},
});

const project = await prisma.project.upsert({
  where: { slug: 'e2e-water' },
  create: {
    slug: 'e2e-water',
    name: 'Water Wells',
    summary: 'Maps community wells',
    problem: 'Wells are not mapped',
    category: 'OPEN_SOFTWARE',
    state: 'APPROVED',
    approvedAt: new Date(),
    ownerUserId: owner.id,
    sdgs: { create: { sdgId: 6, rationale: 'Clean water access' } },
    members: { create: { userId: owner.id, role: 'OWNER' } },
  },
  // e2e-cleanup.ts hides it after each run; the tests need it public.
  update: { visibility: 'PUBLIC' },
});
await prisma.task.upsert({
  where: { id: '00000000-0000-7000-8000-00000000e2e1' },
  create: {
    id: '00000000-0000-7000-8000-00000000e2e1',
    projectId: project.id,
    title: 'Add a LICENSE file',
    state: 'OPEN',
    source: 'MAINTAINER',
    skills: ['docs'],
  },
  update: {},
});
// Reset on every run: the journey spec requests and approves work on this task.
const JOURNEY_TASK = '00000000-0000-7000-8000-00000000e2e2';
await prisma.taskAssignment.deleteMany({ where: { taskId: JOURNEY_TASK } });
await prisma.task.upsert({
  where: { id: JOURNEY_TASK },
  create: {
    id: JOURNEY_TASK,
    projectId: project.id,
    title: 'Translate the README',
    state: 'OPEN',
    source: 'MAINTAINER',
    skills: ['docs'],
  },
  update: { state: 'OPEN' },
});
const org = await prisma.organization.upsert({
  where: { slug: 'e2e-fund' },
  create: {
    slug: 'e2e-fund',
    name: 'Open Fund',
    type: 'FUNDER',
    verificationStatus: 'VERIFIED',
    memberships: { create: { userId: funder.id, role: 'FUNDING_APPROVER' } },
  },
  update: {},
});
const proposal =
  (await prisma.fundingProposal.findFirst({ where: { projectId: project.id, funderOrgId: org.id } })) ??
  (await prisma.fundingProposal.create({
    data: { projectId: project.id, funderOrgId: org.id, createdById: funder.id, state: 'INTEREST' },
  }));

writeFileSync(
  out,
  JSON.stringify(
    {
      projectId: project.id,
      slug: project.slug,
      orgId: org.id,
      proposalId: proposal.id,
      journeyTaskId: JOURNEY_TASK,
      sessions: { owner: owner.token, funder: funder.token, admin: admin.token },
    },
    null,
    2,
  ),
);
console.log(`e2e fixture written to ${out}`);
await prisma.$disconnect();
