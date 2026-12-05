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

/**
 * Throttled 3G (Chrome DevTools "3G"-like: 1.6 Mbps down, 750 kbps up, 300 ms RTT): the main content of public
 * pages is readable within 5 s and the page finishes loading within 10 s.
 */
for (const path of ['/', '/explore', '/tasks', '/projects/e2e-water']) {
  test(`throttled 3G: ${path}`, async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'network throttling uses the Chrome DevTools protocol');
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: 300,
      downloadThroughput: (1.6 * 1024 * 1024) / 8,
      uploadThroughput: (750 * 1024) / 8,
    });
    const start = Date.now();
    await page.goto(path, { waitUntil: 'commit' });
    await expect(page.locator('h1').first()).toBeVisible({ timeout: 5_000 });
    const readable = Date.now() - start;
    await page.waitForLoadState('load', { timeout: 10_000 });
    console.log(`${path} on 3G: readable ${readable} ms, loaded ${Date.now() - start} ms`);
  });
}
