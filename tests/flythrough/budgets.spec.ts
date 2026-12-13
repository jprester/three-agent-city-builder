import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

const { scene } = JSON.parse(readFileSync('pipeline.config.json', 'utf8'));

// Sample the moving camera and traffic together. This measures scene counts, not frame rate.
for (const quality of ['high', 'low']) {
  test(`flythrough budgets @ ${quality}`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await page.addInitScript(() => {
      window.__FLYTHROUGH_SCAN = { step: 0.25, samples: [], done: false };
    });
    await page.goto(`/?camera=flythrough&quality=${quality}&dynres=0&fps=0`);
    await page.waitForFunction(() => window.__FLYTHROUGH_SCAN?.done || (window.__READY && !window.__STATS),
      undefined, { polling: 250 });
    expect(errors).toEqual([]);
    const { samples, done } = await page.evaluate(() => window.__FLYTHROUGH_SCAN!);
    expect(done).toBe(true);
    expect(samples.every((s) => s.calls > 0 && s.triangles > 0 && s.programs > 0)).toBe(true);
    for (const [key, limit] of [
      ['calls', scene.maxDrawCalls], ['triangles', scene.maxTriangles], ['programs', scene.maxPrograms],
    ] as const) {
      const peak = samples.reduce((a, b) => a[key] >= b[key] ? a : b);
      const label = `${quality} ${samples.length} samples, peak ${key} at ${peak.time}s`;
      console.log(`${label}: ${peak[key]} / ${limit}`);
      expect.soft(peak[key], label).toBeLessThanOrEqual(limit);
    }
  });
}
