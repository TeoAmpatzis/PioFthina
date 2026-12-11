import { expect, test } from '@playwright/test';

test('a section link glides instead of jumping, and lands on its section', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto('/gpu/rtx-5060-8gb');
  const link = page.locator('[data-product-tabs] a[href="#specs"]');
  await expect(link).toBeVisible();
  await link.click();
  const seen: number[] = [];
  for (let i = 0; i < 12; i++) { seen.push(await page.evaluate(() => Math.round(scrollY))); await page.waitForTimeout(40); }
  const steps = new Set(seen.filter((y) => y > 0)).size;
  expect(steps).toBeGreaterThan(3); // several frames in between, not one jump
  await expect.poll(() => page.evaluate(() => Math.abs(document.getElementById('specs')!.getBoundingClientRect().top))).toBeLessThan(260);
  await expect(page).toHaveURL(/#specs$/);
});

test('reduced motion keeps the instant jump', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto('/gpu/rtx-5060-8gb');
  await page.locator('[data-product-tabs] a[href="#specs"]').click();
  await expect.poll(() => page.evaluate(() => Math.abs(document.getElementById('specs')!.getBoundingClientRect().top))).toBeLessThan(260);
});
