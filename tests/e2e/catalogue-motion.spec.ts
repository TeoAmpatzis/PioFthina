// QA M5 / M8: filter sections fold with a height + fade, and the list changes without jumping (listMotion.ts).
import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/gpu');
  await page.locator('main [data-product-key]').first().waitFor({ timeout: 20_000 });
});

test('a filter section folds, and a closed one is out of the tab order', async ({ page }) => {
  const all = page.locator('.catalogue-sidebar section.cv-sec:has(> .cv-sec__body)');
  // By position, so the locator still means this section once it opens.
  const same = all.nth(await all.evaluateAll((els) => els.findIndex((e) => e.querySelector(':scope > .cv-sec__body[hidden]'))));
  const head = same.locator('.cv-sec__head');
  const body = same.locator('.cv-sec__body');
  await expect(body).toBeHidden();
  await head.click();
  await expect(body).toBeVisible();
  expect(await same.evaluate((el) => getComputedStyle(el).transitionProperty)).toBe('grid-template-rows');
  await head.click();
  await expect(body).toBeHidden();
  await head.focus();
  await page.keyboard.press('Tab');
  expect(await same.evaluate((el) => el.contains(document.activeElement))).toBe(false);
});

test('a filter change animates the list, keeps the focus and leaves no copies', async ({ page }) => {
  const box = page.locator('.catalogue-sidebar .cv-sec__body:not([hidden]) input[type=checkbox]').first();
  await box.check();
  await box.uncheck();
  await box.check(); // quick clicks: interrupted, never queued
  await expect(page.locator('.cv-ghost')).toHaveCount(0);
  await page.locator('.cv-active .cv-clear').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.cv-active')).toHaveCount(0);
  await expect(page.locator('[id^="results-"]')).toBeFocused();
});

test('table view: a removed row leaves as a copy with its columns, then goes', async ({ page }) => {
  await page.goto('/gpu?view=table');
  const row = page.locator('.catalogue-table tbody tr[data-product-key]').first();
  await row.waitFor({ timeout: 20_000 });
  const widths = (el: Element) => [...el.children].map((c) => Math.round(c.getBoundingClientRect().width));
  const before = await row.evaluate(widths);
  await page.evaluate(() => {
    const w = window as unknown as { __ghost?: number[] };
    new MutationObserver((ms) => {
      for (const n of ms.flatMap((m) => [...m.addedNodes]))
        if (n instanceof HTMLElement && n.matches('tr.cv-ghost')) w.__ghost ??= [...n.children].map((c) => Math.round(c.getBoundingClientRect().width));
    }).observe(document.querySelector('.catalogue-table tbody')!, { childList: true });
  });
  await page.locator('.cv-bar__sorts [role=radio]').nth(1).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __ghost?: number[] }).__ghost)).toEqual(before);
  await expect(page.locator('.cv-ghost')).toHaveCount(0);
});

test('sidebar «Clear» keeps the keyboard focus', async ({ page }) => {
  await page.locator('.catalogue-sidebar .cv-sec__body:not([hidden]) input[type=checkbox]').first().check();
  const clear = page.locator('.catalogue-sidebar .cv-clear');
  await clear.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.cv-active')).toHaveCount(0);
  await expect(clear).toBeFocused();
});

test('reduced motion: no animation and no copies', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.locator('.cv-bar__sorts [role=radio]').nth(1).click();
  expect(await page.locator('[id^="results-"]').evaluate((el) => el.getAnimations({ subtree: true }).length)).toBe(0);
  await expect(page.locator('.cv-ghost')).toHaveCount(0);
});
