/* global process, console */
// Captures the product tour screenshots from a running app with the demo data loaded.
//   pnpm --filter @pipeline/db demo:tour /tmp/demo.json
//   node scripts/capture-tour.mjs http://localhost:3100 /tmp/demo.json
// Writes public/tour/<key>.jpg. Then refresh the landing preview (page-weight budget):
//   cwebp -q 72 -resize 1200 0 public/tour/owner-dashboard.jpg -o public/tour/preview.webp
// Keys must match SHOTS in src/app/tour/shots.ts.
import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const [base, fixture] = process.argv.slice(2);
if (!base || !fixture) throw new Error('usage: capture-tour.mjs <base-url> <demo.json>');
const fx = JSON.parse(readFileSync(fixture, 'utf8'));
const p = `/workspace/projects/${fx.projectId}`;
const shots = [
  ['owner-dashboard', 'owner', p],
  ['owner-roadmap', 'owner', `${p}/roadmap`],
  ['owner-application', 'owner', `${p}/application`],
  ['public-project', null, `/projects/${fx.slug}`],
  ['public-explore', null, '/explore'],
  ['contributor-tasks', 'contributor', '/tasks'],
  ['contributor-profile', 'contributor', '/workspace/profile'],
  ['funder-proposal', 'funder', `/workspace/funding/${fx.proposalId}`],
  ['admin-admissions', 'admin', '/admin/admissions'],
];

const browser = await chromium.launch();
for (const [key, role, path] of shots) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  if (role) await ctx.addCookies([{ name: 'authjs.session-token', value: fx.sessions[role], url: base }]);
  const page = await ctx.newPage();
  const res = await page.goto(base + path, { waitUntil: 'networkidle' });
  if (!res?.ok()) throw new Error(`${path}: HTTP ${res?.status()}`);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `public/tour/${key}.jpg`, type: 'jpeg', quality: 80 });
  console.log(`✓ ${key}`);
  await ctx.close();
}
await browser.close();
