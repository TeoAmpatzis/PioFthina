// Search rows show the model's photo (an id file per category, src/lib/searchPhotos.ts); the id must be the one the product page shows.
/* global PerformanceObserver */
import { expect, test } from '@playwright/test';

test.beforeEach(({ page }) => page.addInitScript(() => localStorage.setItem('lang', 'el')));
const idOf = (src: string | null) => /\/img\/([a-z]+\/[0-9a-f]{12})-\d+\.webp/.exec(src ?? '')?.[1];

test('a result row\'s photo is the photo of the same model\'s page, and only the shown categories\' id files load', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const files: string[] = [];
  page.on('request', (r) => /\/data\/search-photos\//.test(r.url()) && files.push(new URL(r.url()).pathname));
  await page.goto('/search?q=b850&cat=mobo');
  const rowPhoto = page.locator('.search-results > li img').first();
  await expect(rowPhoto).toBeVisible({ timeout: 20_000 });
  const id = idOf(await rowPhoto.getAttribute('src'));
  expect(id).toMatch(/^mobo\//);
  expect(files).toEqual(['/data/search-photos/mobo.json']);
  await page.locator('.search-results > li a.search-result-name').first().click();
  await expect(page).toHaveURL(/\/mobo\//);
  const productPhoto = page.locator('main img[src*="/img/mobo/"]').first();
  await expect(productPhoto).toBeVisible({ timeout: 20_000 });
  expect(idOf(await productPhoto.getAttribute('src'))).toBe(id);
});

for (const [width, q] of [[1440, 'rtx 5060'], [360, 'rtx 5060'], [1440, 'logitech'], [360, 'logitech']] as const)
  test(`photos arrive without moving the page: «${q}» at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.addInitScript(() => {
      (window as unknown as { __cls: number }).__cls = 0;
      new PerformanceObserver((list) => { for (const e of list.getEntries() as unknown as { value: number; hadRecentInput: boolean }[]) if (!e.hadRecentInput) (window as unknown as { __cls: number }).__cls += e.value; }).observe({ type: 'layout-shift', buffered: true });
    });
    await page.goto('/search?q=' + encodeURIComponent(q));
    await expect(page.locator('.search-results > li img').first()).toBeVisible({ timeout: 20_000 });
    await page.waitForTimeout(800);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    console.log(`CLS ${q} @${width}: ${await page.evaluate(() => (window as unknown as { __cls: number }).__cls)}`);
    expect(await page.evaluate(() => (window as unknown as { __cls: number }).__cls)).toBeLessThan(0.02);
  });

test('a stale id file (another build) is ignored: icons, never a wrong photo', async ({ page }) => {
  await page.route('**/data/search-photos/*.json*', (r) => r.fulfill({ json: { builtAt: 'another-build', p: 'a'.repeat(120000) } }));
  await page.goto('/search?q=b850&cat=mobo');
  await expect(page.locator('.search-results > li').first()).toBeVisible({ timeout: 20_000 });
  await page.waitForTimeout(500);
  await expect(page.locator('.search-results > li img')).toHaveCount(0);
});
