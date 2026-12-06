import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

// Scan the settled page: entrance animations fade text in, and axe would measure contrast mid-fade.
test.use({ reducedMotion: 'reduce' });

const noSeriousA11yIssues = async (page: Page) => {
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
};

test('landing and explore pages render without serious accessibility issues', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  // The hero's link; the closing card repeats it further down.
  await expect(page.getByRole('link', { name: 'Explore projects' }).first()).toBeVisible();
  await noSeriousA11yIssues(page);
  await page.goto('/explore?q=water');
  await expect(page.getByRole('search')).toBeVisible();
  await noSeriousA11yIssues(page);
});

test('signed-out visitors are sent to sign in, with a provider-independent email option', async ({
  page,
}) => {
  await page.goto('/workspace');
  await expect(page).toHaveURL(/\/signin\?callbackUrl=%2Fworkspace|\/signin\?callbackUrl=\/workspace/);
  await expect(page.getByLabel(/email/i)).toBeVisible();
  await noSeriousA11yIssues(page);
});

test('hidden and missing projects look the same to the public', async ({ page, request }) => {
  const res = await request.get('/api/v1/public/projects/does-not-exist');
  expect(res.status()).toBe(404);
  expect(await res.json()).toEqual({ error: { code: 'project.not_found', message: 'project.not_found' } });
  expect((await page.goto('/projects/does-not-exist'))?.status()).toBe(404);
});

test('the API rejects anonymous job requests with a stable error code', async ({ request }) => {
  const res = await request.post('/api/v1/demo/summaries', { data: { text: 'hi' } });
  expect(res.status()).toBe(401);
  expect(await res.json()).toMatchObject({ error: { code: 'auth.required' } });
  expect(res.headers()['x-correlation-id']).toBeTruthy();
});

test('open data: datasets are public, CSV is served and schemas are published', async ({ request }) => {
  const csv = await request.get('/api/v1/public/datasets/projects?format=csv');
  expect(csv.status()).toBe(200);
  expect(csv.headers()['content-type']).toContain('text/csv');
  expect((await csv.text()).split('\r\n')[0]).toContain('slug,name');
  const schema = await request.get('/api/v1/public/datasets/schemas/tasks');
  expect(await schema.json()).toMatchObject({ $id: 'pipeline:dataset:tasks', type: 'array' });
});
