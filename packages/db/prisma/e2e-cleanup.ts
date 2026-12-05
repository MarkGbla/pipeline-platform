import 'dotenv/config';
import { createPrismaClient } from '../src/client';

/**
 * Runs after the end-to-end tests (apps/web/e2e/teardown.ts) so a local database isn't left full of test data:
 * deletes the projects and accounts the journey tests create and hides the fixture project from public pages.
 * e2e-fixture.ts makes it public again before the next run. Local databases only.
 */
const url = process.env.MIGRATE_DATABASE_URL ?? process.env.DATABASE_URL ?? '';
if (process.env.NODE_ENV === 'production' || !/@(localhost|127\.0\.0\.1)[:/]/.test(url))
  throw new Error('e2e cleanup: local databases only');
const prisma = createPrismaClient(url);

// Only the journey test's own projects: its slug pattern, owned by an @e2e.test account.
const ids = (
  await prisma.project.findMany({
    where: {
      slug: { startsWith: 'journey-clinic-' },
      members: { some: { role: 'OWNER', user: { email: { endsWith: '@e2e.test' } } } },
    },
    select: { id: true },
  })
).map((p) => p.id);
// These records are kept when a real project goes (onDelete: Restrict); test projects take them along.
await prisma.$transaction([
  prisma.ownerAttestation.deleteMany({ where: { projectId: { in: ids } } }),
  prisma.screeningReport.deleteMany({ where: { projectId: { in: ids } } }),
  prisma.admissionReview.deleteMany({ where: { projectId: { in: ids } } }),
  prisma.project.deleteMany({ where: { id: { in: ids } } }),
]);
await prisma.project.updateMany({ where: { slug: 'e2e-water' }, data: { visibility: 'UNLISTED' } });
// Accounts the magic-link journey creates (journey-<timestamp>@e2e.test); sessions and links go with them.
const { count: accounts } = await prisma.user.deleteMany({
  where: { email: { startsWith: 'journey-', endsWith: '@e2e.test' } },
});
console.log(
  `e2e cleanup: removed ${ids.length} journey project(s) and ${accounts} journey account(s), hid the fixture project`,
);
await prisma.$disconnect();
