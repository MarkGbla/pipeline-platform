import 'dotenv/config';
import { randomBytes } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { CURRENT_STANDARD } from '@pipeline/dpg-standard';
import { createPrismaClient } from '../src/client';

/**
 * Demo data for the product tour screenshots (apps/web/scripts/capture-tour.mjs). Every project name ends in
 * "(demo)" and the tour labels the screens as a demo. Local databases only; safe to re-run.
 */
const url = process.env.MIGRATE_DATABASE_URL ?? process.env.DATABASE_URL ?? '';
if (process.env.NODE_ENV === 'production' || !/@(localhost|127\.0\.0\.1)[:/]/.test(url))
  throw new Error('demo-tour: local databases only');
const out = process.argv[2];
if (!out) throw new Error('usage: demo-tour <output.json>');
const prisma = createPrismaClient(url);
const day = 864e5;
const ago = (d: number) => new Date(Date.now() - d * day);

async function user(email: string, name: string, admin = false) {
  const u = await prisma.user.upsert({
    where: { email },
    create: { email, emailVerified: new Date(), name },
    update: { name },
  });
  if (admin)
    await prisma.platformAdmin.upsert({
      where: { userId: u.id },
      create: { userId: u.id, role: 'ADMIN', grantReason: 'Demo tour' },
      update: { role: 'ADMIN', revokedAt: null },
    });
  const token = randomBytes(24).toString('hex');
  await prisma.session.create({
    data: {
      userId: u.id,
      sessionToken: token,
      expires: new Date(Date.now() + day),
      elevatedUntil: admin ? new Date(Date.now() + 3600_000) : null,
    },
  });
  return { id: u.id, token };
}

const owner = await user('owner@demo.test', 'Demo owner');
const contributor = await user('contributor@demo.test', 'Demo contributor');
const funder = await user('funder@demo.test', 'Demo funder');
const admin = await user('admin@demo.test', 'Demo admin', true);

await prisma.contributorProfile.upsert({
  where: { userId: contributor.id },
  create: {
    userId: contributor.id,
    handle: 'demo-contributor',
    headline: 'Backend and docs',
    skills: ['docs', 'typescript'],
    sdgInterests: [3],
    experience: 'SOME',
    publicFields: ['name', 'headline', 'skills', 'sdgInterests'],
  },
  update: {},
});

async function project(
  slug: string,
  data: {
    name: string;
    summary: string;
    problem: string;
    users: string;
    sdgs: [number, string][];
    state: 'APPROVED' | 'UNDER_REVIEW';
  },
) {
  return prisma.project.upsert({
    where: { slug },
    create: {
      slug,
      name: data.name,
      summary: data.summary,
      problem: data.problem,
      intendedUsers: data.users,
      category: 'OPEN_SOFTWARE',
      license: 'MIT',
      state: data.state,
      approvedAt: data.state === 'APPROVED' ? ago(40) : null,
      submittedAt: ago(data.state === 'APPROVED' ? 45 : 2),
      ownerUserId: owner.id,
      sdgs: { create: data.sdgs.map(([sdgId, rationale]) => ({ sdgId, rationale })) },
      members: { create: { userId: owner.id, role: 'OWNER' } },
    },
    update: { state: data.state },
  });
}

const clinic = await project('demo-clinic-records', {
  name: 'Clinic Records (demo)',
  summary: 'Offline-first patient records for community health clinics.',
  problem: 'Small clinics keep patient history on paper, so records are lost between visits and referrals.',
  users: 'Nurses and community health workers in clinics with unreliable internet.',
  sdgs: [
    [3, 'Keeps patient history available at every visit.'],
    [10, 'Built for clinics that commercial systems ignore.'],
  ],
  state: 'APPROVED',
});
await project('demo-water-points', {
  name: 'Water Points (demo)',
  summary: 'Maps community water points and logs repairs.',
  problem: 'Broken pumps go unreported for weeks.',
  users: 'Water committees and district engineers.',
  sdgs: [[6, 'Keeps water points working.']],
  state: 'APPROVED',
});
await project('demo-school-attendance', {
  name: 'School Attendance (demo)',
  summary: 'Attendance registers on basic phones, with weekly summaries for head teachers.',
  problem: 'Paper registers make it hard to spot pupils who are dropping out.',
  users: 'Teachers and head teachers in primary schools.',
  sdgs: [[4, 'Helps schools notice pupils at risk of leaving.']],
  state: 'APPROVED',
});
await project('demo-market-prices', {
  name: 'Market Prices (demo)',
  summary: 'Daily crop prices from local markets, sent by SMS.',
  problem: 'Farmers sell without knowing prices in the next town.',
  users: 'Smallholder farmers and traders.',
  sdgs: [[2, 'Helps farmers get a fair price.']],
  state: 'UNDER_REVIEW',
});

// Two assessment runs: an earlier, weaker one and the current one, so the dashboard can show progress.
type S = 'MET' | 'PARTIAL' | 'NOT_MET' | 'HUMAN_VERIFICATION_REQUIRED';
const CURRENT: Record<string, S> = {
  '1': 'MET',
  '2': 'MET',
  '3': 'MET',
  '4': 'MET',
  '5': 'PARTIAL',
  '6': 'NOT_MET',
  '7': 'HUMAN_VERIFICATION_REQUIRED',
  '8': 'MET',
  '9': 'MET',
  '9a': 'MET',
  '9b': 'MET',
  '9c': 'MET',
};
const EARLIER: Record<string, S> = { ...CURRENT, '3': 'PARTIAL', '5': 'NOT_MET', '8': 'PARTIAL' };
await prisma.assessmentRun.deleteMany({ where: { projectId: clinic.id } });
for (const [statuses, when, current] of [
  [EARLIER, 21, false],
  [CURRENT, 2, true],
] as const) {
  const met = ['1', '2', '3', '4', '5', '6', '7', '8', '9'].filter((i) => statuses[i] === 'MET').length;
  await prisma.assessmentRun.create({
    data: {
      projectId: clinic.id,
      standardVersion: CURRENT_STANDARD.version,
      assessorVersion: 'demo',
      trigger: current ? 'push' : 'baseline',
      status: 'COMPLETED',
      isCurrent: current,
      metCount: met,
      readiness: Math.round((met / 9) * 100),
      aiAvailable: true,
      createdAt: ago(when),
      startedAt: ago(when),
      completedAt: ago(when),
      indicators: {
        create: Object.entries(statuses).map(([indicator, status]) => ({
          indicator,
          status,
          isMetCounted:
            status === 'MET' && !indicator.startsWith('9') ? true : indicator === '9' && status === 'MET',
        })),
      },
      rules: {
        create: CURRENT_STANDARD.rules.map((r) => {
          const status = statuses[r.indicator] ?? 'MET';
          const ok = status === 'MET';
          return {
            ruleId: r.id,
            indicator: r.indicator,
            ruleType: r.type,
            mandatory: r.mandatory,
            status,
            findings: ok ? `Found: ${r.evidence[0]}` : `Missing or incomplete: ${r.evidence[0]}`,
            gaps: ok ? [] : r.evidence,
            recommendedActions: ok ? [] : [r.guidance],
            evidenceFingerprint: 'demo',
          };
        }),
      },
    },
  });
}

const TASKS: [string, string, string, string[], number][] = [
  [
    '00000000-0000-7000-8000-00000000d001',
    'Add a CSV and JSON export for clinic data',
    '6',
    ['typescript', 'api'],
    3,
  ],
  [
    '00000000-0000-7000-8000-00000000d002',
    'Write a setup guide for a single clinic server',
    '5',
    ['docs'],
    2,
  ],
  [
    '00000000-0000-7000-8000-00000000d003',
    'Document how patient data is stored and deleted',
    '7',
    ['docs', 'privacy'],
    2,
  ],
  [
    '00000000-0000-7000-8000-00000000d004',
    'Add Krio translations to the intake form',
    '8',
    ['translation'],
    1,
  ],
];
for (const [id, title, indicator, skills, complexity] of TASKS) {
  const rule = CURRENT_STANDARD.rules.find((r) => r.indicator === indicator)!;
  await prisma.task.upsert({
    where: { id },
    create: {
      id,
      projectId: clinic.id,
      title,
      description: rule.guidance,
      state: 'OPEN',
      source: 'AI',
      skills,
      complexity,
      indicators: { create: { ruleId: rule.id, indicator } },
    },
    update: { state: 'OPEN' },
  });
}

const org = await prisma.organization.upsert({
  where: { slug: 'demo-health-fund' },
  create: {
    slug: 'demo-health-fund',
    name: 'Health Fund (demo)',
    type: 'FUNDER',
    verificationStatus: 'VERIFIED',
    memberships: { create: { userId: funder.id, role: 'FUNDING_APPROVER' } },
  },
  update: {},
});
const proposal =
  (await prisma.fundingProposal.findFirst({ where: { projectId: clinic.id, funderOrgId: org.id } })) ??
  (await prisma.fundingProposal.create({
    data: {
      projectId: clinic.id,
      funderOrgId: org.id,
      createdById: funder.id,
      state: 'INTEREST',
      currency: 'USD',
      proposedTotalMinor: 2_500_000n,
      notes: 'Interested in funding the data export and the setup guide.',
    },
  }));

writeFileSync(
  out,
  JSON.stringify(
    {
      projectId: clinic.id,
      slug: clinic.slug,
      orgId: org.id,
      proposalId: proposal.id,
      sessions: {
        owner: owner.token,
        contributor: contributor.token,
        funder: funder.token,
        admin: admin.token,
      },
    },
    null,
    2,
  ),
);
console.log(`demo tour data written to ${out}`);
await prisma.$disconnect();
