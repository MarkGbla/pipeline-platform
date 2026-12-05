import { execFileSync } from 'node:child_process';

/** Removes the test data the run left in a local database (packages/db/prisma/e2e-cleanup.ts). */
export default function teardown() {
  // Best effort: a run against a remote deployment, or without database access, has nothing to clean up here.
  if (
    !/@(localhost|127\.0\.0\.1)[:/]/.test(process.env.MIGRATE_DATABASE_URL ?? process.env.DATABASE_URL ?? '')
  )
    return;
  try {
    execFileSync('pnpm', ['--filter', '@pipeline/db', 'e2e:cleanup'], { stdio: 'inherit' });
  } catch {
    console.warn('e2e cleanup failed; test data is left in the database');
  }
}
