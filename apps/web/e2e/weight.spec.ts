import { expect, test } from '@playwright/test';

/**
 * P4.2 low-bandwidth budget for public pages: compressed bytes over the wire, measured in the browser.
 * Raise a budget only on purpose; most visitors are on slow mobile connections.
 */
const BUDGET = { js: 220_000, total: 320_000 }; // ~30% above what shipped at the end of Phase 3

for (const path of ['/', '/explore', '/tasks', '/projects/e2e-water']) {
  test(`page weight: ${path}`, async ({ page }) => {
    await page.goto(path, { waitUntil: 'networkidle' });
    const r = await page.evaluate(() =>
      (performance.getEntriesByType('resource') as PerformanceResourceTiming[])
        .concat(performance.getEntriesByType('navigation') as PerformanceResourceTiming[])
        .map((e) => ({ name: e.name, size: e.transferSize, type: e.initiatorType })),
    );
    const js = r.filter((e) => e.name.endsWith('.js') || e.type === 'script').reduce((a, e) => a + e.size, 0);
    const total = r.reduce((a, e) => a + e.size, 0);
    console.log(`${path}: js ${js} B, total ${total} B`);
    expect(js, `${path} JS bytes`).toBeLessThan(BUDGET.js);
    expect(total, `${path} total bytes`).toBeLessThan(BUDGET.total);
  });
}
