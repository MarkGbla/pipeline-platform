import type { Contributors } from '@/components/project-card';
import { getContainer } from './container';

/** Avatar-row data for a list of project cards, keyed by slug. A project that fails to load just shows no row. */
export async function contributorsBySlug(slugs: string[]): Promise<Record<string, Contributors>> {
  const activity = getContainer().services.activity;
  const rows = await Promise.all(
    slugs.map((s) => activity.publicContributors(s, 4).catch(() => ({ people: [], others: 0 }))),
  );
  return Object.fromEntries(slugs.map((s, i) => [s, rows[i]!]));
}
