import { defineConfig, devices } from '@playwright/test';

const PORT = Number(process.env.E2E_PORT ?? 3100);
// E2E_BASE_URL: test an already running deployment (the Compose self-host job) instead of starting `next start`.
const EXTERNAL = process.env.E2E_BASE_URL;

// Smoke tests against a production build. Needs DATABASE_URL (migrated + seeded) and AUTH_SECRET in the env.
export default defineConfig({
  testDir: './e2e',
  globalTeardown: './e2e/teardown.ts',
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: EXTERNAL ?? `http://localhost:${PORT}`, trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: EXTERNAL
    ? undefined
    : {
        // shortcut: `next start` warns under `output: standalone` but serves static assets without the copy step.
        command: `pnpm exec next start -p ${PORT}`,
        url: `http://localhost:${PORT}/api/v1/sdgs`,
        reuseExistingServer: !process.env.CI,
        timeout: 60_000,
      },
});
