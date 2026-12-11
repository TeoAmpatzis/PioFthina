import { expect, test } from '@playwright/test';

test('maker chips filter the offer versions of a graphics card', async ({ page }) => {
  await page.addInitScript(() => { localStorage.clear(); localStorage.setItem('lang', 'en'); });
  await page.goto('/gpu/rtx-5060-8gb');
  const offers = page.locator('.product-offers');
  await expect(offers).toBeVisible();
  const chips = offers.locator('.product-makers button');
  await expect(chips.first()).toHaveText('All');
  expect(await chips.count()).toBeGreaterThan(3);
  const before = Number(await offers.getAttribute('data-groups'));
  await chips.nth(1).click();
  await expect(chips.nth(1)).toHaveAttribute('aria-pressed', 'true');
  await expect(offers).toHaveAttribute('data-groups', '1');
  await chips.first().click();
  await expect(offers).toHaveAttribute('data-groups', String(before));
});

test('a processor page has no maker chips', async ({ page }) => {
  await page.goto('/cpu/athlon-3000g');
  await expect(page.locator('.product-offers')).toBeVisible();
  await expect(page.locator('.product-makers')).toHaveCount(0);
});
