// The phone's safe area (the iPhone home-bar strip): `env(safe-area-inset-bottom)` is 0 in a normal test browser, so the
// bottom bar and the sheets are never tested with it. Chromium can set it (DevTools `Emulation.setSafeAreaInsetsOverride`),
// so here the bottom inset is 34 px, as on an iPhone with a home bar. Runs only in the touch projects (npm run e2e:mobile).
import { expect, test } from '@playwright/test';

const INSET = 34;
test.beforeEach(async ({ page, context, isMobile }) => {
  test.skip(!isMobile, 'phone and tablet projects only');
  await page.addInitScript(() => localStorage.setItem('lang', 'el'));
  const cdp = await context.newCDPSession(page);
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 47, bottom: INSET, left: 0, right: 0 } });
});

test('the bottom bar stays above the home bar, and the page has room for it', async ({ page }) => {
  await page.goto('/gpu');
  await expect(page.locator('[data-product-link]').first()).toBeVisible();
  const bar = page.locator('nav.shell-tabs');
  test.skip((await bar.count()) === 0 || !(await bar.isVisible()), 'no bottom bar at this width');
  const gap = await bar.evaluate((el) => innerHeight - el.getBoundingClientRect().bottom);
  expect(gap).toBeGreaterThanOrEqual(INSET); // the 8 px margin plus the inset
  const room = await page.locator('.shell-tabs-room').evaluate((el) => el.getBoundingClientRect().height);
  expect(room).toBeGreaterThanOrEqual(84 + INSET - 1); // the page's last line can scroll clear of the bar
});

test('a bottom sheet keeps its last row above the home bar', async ({ page }) => {
  await page.goto('/gpu');
  await expect(page.locator('[data-product-link]').first()).toBeVisible(); // the toolbar is there once the list is
  const sort = page.locator('.cv-xbar__sort'); // below 1024 px; wider screens open a small menu instead of a sheet
  test.skip(!(await sort.isVisible()), 'the sort opens a menu, not a sheet, at this width');
  await sort.click();
  const sheet = page.locator('.catalogue-bottom-sheet');
  await expect(sheet).toBeVisible();
  await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations !== Infinity).map((a) => a.finished.catch(() => undefined)))); // it slides up first (a loop never finishes)
  const pad = await sheet.locator('.overflow-y-auto').evaluate((el) => parseFloat(getComputedStyle(el).paddingBottom));
  expect(pad).toBeGreaterThanOrEqual(INSET);
  const last = await sheet.getByRole('radio').last().evaluate((el) => innerHeight - el.getBoundingClientRect().bottom);
  expect(last).toBeGreaterThanOrEqual(INSET);
});
