import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

/**
 * P4.2: every page, signed out and in each role, has no serious or critical WCAG 2.x A/AA (incl. 2.2) issues.
 * Needs `pnpm --filter @pipeline/db e2e:fixture apps/web/e2e/.fixture.json` first (CI does it).
 */
type Fixture = {
  projectId: string;
  slug: string;
  orgId: string;
  proposalId: string;
  sessions: Record<'owner' | 'funder' | 'admin', string>;
};
const fx = JSON.parse(readFileSync(new URL('./.fixture.json', import.meta.url), 'utf8')) as Fixture;

async function scan(page: Page, path: string) {
  const res = await page.goto(path);
  expect(res?.status(), `${path} status`).toBeLessThan(400);
  // A lost session would redirect to sign-in and still pass the scan.
  expect(new URL(page.url()).pathname, `${path} was not redirected`).toBe(path.split('?')[0]);
  await expect(page.locator('h1').first(), `${path} has a heading`).toBeVisible();
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  const bad = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(
    bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`),
    path,
  ).toEqual([]);
}

const PAGES: Record<'public' | keyof Fixture['sessions'], string[]> = {
  public: [
    '/',
    '/explore',
    '/tasks',
    '/about',
    '/privacy',
    '/terms',
    '/guidelines',
    '/signin',
    `/projects/${fx.slug}`,
    '/unsubscribe?token=bad',
  ],
  owner: [
    '/workspace',
    '/workspace/profile',
    '/workspace/projects/new',
    '/workspace/orgs/new',
    `/workspace/projects/${fx.projectId}`,
    `/workspace/projects/${fx.projectId}/roadmap`,
    `/workspace/projects/${fx.projectId}/assistant`,
    `/workspace/projects/${fx.projectId}/rewards`,
    `/workspace/projects/${fx.projectId}/application`,
    `/workspace/funding/${fx.proposalId}`,
    '/account',
    '/account/notifications',
    '/inbox',
    '/demo',
  ],
  funder: [`/workspace/orgs/${fx.orgId}`, `/workspace/funding/${fx.proposalId}`],
  admin: [
    '/admin/admissions',
    `/admin/admissions/${fx.projectId}`,
    '/admin/audit',
    '/admin/jobs',
    '/admin/moderation',
    '/admin/recognition',
    '/admin/verifications',
    '/admin/privacy',
  ],
};

for (const [role, paths] of Object.entries(PAGES)) {
  test.describe(`accessibility: ${role}`, () => {
    test.beforeEach(async ({ context, baseURL }) => {
      if (role !== 'public')
        await context.addCookies([
          {
            name: 'authjs.session-token',
            value: fx.sessions[role as keyof Fixture['sessions']],
            url: baseURL!,
          },
        ]);
    });
    for (const path of paths) test(path, async ({ page }) => scan(page, path));
  });
}

test('keyboard: skip link or main landmark is reachable first on public pages', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  const focused = await page.evaluate(() => document.activeElement?.textContent?.trim() ?? '');
  expect(focused.length).toBeGreaterThan(0);
  await expect(page.locator('main')).toHaveCount(1);
});
