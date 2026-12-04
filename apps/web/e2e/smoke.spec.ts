import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('home page lists the 17 SDGs and has no serious accessibility issues', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Pipeline' })).toBeVisible();
  await expect(page.getByRole('listitem')).toHaveCount(17);
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
});

test('the demo asks anonymous visitors to sign in, with a provider-independent email option', async ({
  page,
}) => {
  await page.goto('/demo');
  await expect(page).toHaveURL(/\/api\/auth\/signin/);
  await expect(page.getByLabel(/email/i)).toBeVisible();
});

test('the API rejects anonymous job requests with a stable error code', async ({ request }) => {
  const res = await request.post('/api/v1/demo/summaries', { data: { text: 'hi' } });
  expect(res.status()).toBe(401);
  expect(await res.json()).toMatchObject({ error: { code: 'auth.required' } });
  expect(res.headers()['x-correlation-id']).toBeTruthy();
});
