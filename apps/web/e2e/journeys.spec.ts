import { readFileSync } from 'node:fs';
import { expect, request as pw, test, type APIRequestContext } from '@playwright/test';

/**
 * P4.6 core journeys, through the real API and pages. Runs everywhere; two parts need more of the stack:
 * - E2E_FULL_STACK=1: the worker is running (Compose), so screening moves a submitted project to review.
 * - MAILPIT_URL: sign-in emails can be read (Compose's Mailpit), so the magic link is followed for real.
 */
type Fixture = {
  projectId: string;
  journeyTaskId: string;
  sessions: Record<'owner' | 'funder' | 'admin', string>;
};
const fx = JSON.parse(readFileSync(new URL('./.fixture.json', import.meta.url), 'utf8')) as Fixture;
const OWNER_ATTESTATION_VERSION = '2026-12-v1'; // packages/domain OWNER_ATTESTATION.version

async function as(role: keyof Fixture['sessions'], baseURL: string): Promise<APIRequestContext> {
  return pw.newContext({
    baseURL,
    // Same-origin like the app's own fetches (the proxy refuses cross-site state changes).
    extraHTTPHeaders: { cookie: `authjs.session-token=${fx.sessions[role]}`, origin: baseURL },
  });
}
async function ok<T>(res: Awaited<ReturnType<APIRequestContext['get']>>, label: string): Promise<T> {
  expect(res.status(), `${label}: ${await res.text()}`).toBeLessThan(300);
  return (await res.json()) as T;
}

test.describe.configure({ mode: 'serial' });
let submitted: { id: string; slug: string; name: string } | undefined;

test('owner registers a project and submits it for admission', async ({ baseURL }) => {
  const owner = await as('owner', baseURL!);
  const name = `Journey Clinic ${Date.now()}`;
  const draft = await ok<{ id: string; slug: string; revision: number }>(
    await owner.post('/api/v1/projects', { data: { name } }),
    'create draft',
  );
  await ok(
    await owner.patch(`/api/v1/projects/${draft.id}`, {
      data: {
        revision: draft.revision,
        summary: 'Clinic appointment reminders by SMS',
        problem: 'Patients miss appointments without reminders',
        category: 'OPEN_SOFTWARE',
        sdgs: [{ sdgId: 3, rationale: 'Good health' }],
      },
    }),
    'fill in',
  );
  await ok(
    await owner.post(`/api/v1/projects/${draft.id}/attestation`, {
      data: { textVersion: OWNER_ATTESTATION_VERSION },
    }),
    'attest',
  );
  await ok(await owner.post(`/api/v1/projects/${draft.id}/submit`), 'submit');

  // Not public before admission.
  const anon = await pw.newContext({ baseURL });
  expect((await anon.get(`/projects/${draft.slug}`)).status()).toBe(404);
  submitted = { id: draft.id, slug: draft.slug, name };
});

test('the worker screens it, an admin admits it and the public can see it', async ({ baseURL }) => {
  test.skip(!process.env.E2E_FULL_STACK, 'screening needs the worker (E2E_FULL_STACK=1)');
  test.setTimeout(180_000);
  const { id, slug, name } = submitted!;
  const draft = { id, slug };
  const anon = await pw.newContext({ baseURL });
  const admin = await as('admin', baseURL!);
  await expect
    .poll(
      async () =>
        (
          (await (await admin.get(`/api/v1/admin/admissions/${draft.id}`)).json()) as {
            project?: { state?: string };
          }
        ).project?.state,
      { timeout: 120_000, intervals: [2_000] },
    )
    .toBe('UNDER_REVIEW');
  await ok(
    await admin.post(`/api/v1/admin/admissions/${draft.id}`, {
      data: { decision: 'APPROVE', rationale: 'Meets the admission criteria (journey test).' },
    }),
    'admit',
  );
  const page = await anon.get(`/projects/${draft.slug}`);
  expect(page.status()).toBe(200);
  expect(await page.text()).toContain(name);
  const data = await ok<{ slug: string }[]>(await anon.get('/api/v1/public/datasets/projects'), 'dataset');
  expect(data.map((p) => p.slug)).toContain(draft.slug);
});

test('a contributor asks to work on a task and the owner approves', async ({ baseURL }) => {
  const contributor = await as('funder', baseURL!);
  const a = await ok<{ id: string }>(
    await contributor.post(`/api/v1/tasks/${fx.journeyTaskId}/assignments`, {
      data: { message: 'I can do this' },
    }),
    'request',
  );
  const owner = await as('owner', baseURL!);
  await ok(await owner.post(`/api/v1/assignments/${a.id}/decision`, { data: { approve: true } }), 'approve');
  const again = await contributor.post(`/api/v1/tasks/${fx.journeyTaskId}/assignments`, { data: {} });
  expect(again.status(), 'task is no longer open').toBeGreaterThanOrEqual(400);
});

test('the owner exports the application draft; others cannot', async ({ baseURL }) => {
  const owner = await as('owner', baseURL!);
  const md = await owner.get(`/api/v1/projects/${fx.projectId}/application/export?format=md`);
  expect(md.status()).toBe(200);
  expect(await md.text()).toContain('Water Wells');
  const funder = await as('funder', baseURL!);
  expect((await funder.get(`/api/v1/projects/${fx.projectId}/application/export?format=md`)).status()).toBe(
    404,
  );
});

test('sign in with an emailed magic link', async ({ page }) => {
  const mailpit = process.env.MAILPIT_URL;
  test.skip(!mailpit, 'needs Mailpit (MAILPIT_URL)');
  const email = `journey-${Date.now()}@e2e.test`;
  await page.goto('/signin');
  await page.getByLabel('Email address').fill(email);
  await page.getByRole('button', { name: 'Email me a sign-in link' }).click();
  await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible();
  const mail = await pw.newContext({ baseURL: mailpit });
  let id: string | undefined;
  await expect
    .poll(
      async () => {
        const r = (await (
          await mail.get(`/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`)
        ).json()) as {
          messages: { ID: string }[];
        };
        return (id = r.messages[0]?.ID);
      },
      { timeout: 30_000 },
    )
    .toBeTruthy();
  const text = ((await (await mail.get(`/api/v1/message/${id}`)).json()) as { Text: string }).Text;
  const link = text.match(/https?:\/\/\S+/)![0];
  await page.goto(link);
  await expect(page).toHaveURL(/\/workspace$/);
  const tour = page.getByRole('dialog', { name: 'Welcome to your workspace' });
  await expect(tour).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(tour).toBeHidden();

  await page.reload();
  const replay = page.getByRole('button', { name: 'Take a tour' });
  await expect(replay).toBeVisible();
  await expect(tour).toBeHidden();
  await replay.click();
  await tour.getByRole('button', { name: 'Start tour' }).click();
  for (const step of ['Start or open a project', 'Find your way around', 'Check what needs your attention']) {
    const popover = page.getByRole('dialog', { name: step });
    await expect(popover).toBeVisible();
    await popover.getByRole('button', { name: 'Next' }).click();
  }
  await page
    .getByRole('dialog', { name: 'Set up your public profile' })
    .getByRole('button', { name: 'Done' })
    .click();
  await expect(replay).toBeFocused();

  await page.goto('/account');
  await expect(page).toHaveURL(/\/account$/);
  await expect(page.getByText(email)).toBeVisible();
});

test('the admin console has its own sign-in; signed-in non-admins get no way in', async ({
  page,
  context,
  baseURL,
}) => {
  await page.goto('/admin');
  await expect(page).toHaveURL(/\/admin\/signin$/);
  await expect(page.getByRole('heading', { name: 'Sign in to the admin console' })).toBeVisible();
  await context.addCookies([{ name: 'authjs.session-token', value: fx.sessions.owner, url: baseURL! }]);
  await page.goto('/admin/signin');
  await expect(page.getByRole('heading', { name: 'This account has no admin access' })).toBeVisible();
  expect((await page.goto('/admin'))?.status()).toBe(404);
});
