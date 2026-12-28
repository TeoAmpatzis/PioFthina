// The Search board's «typo» view (a Latin query typed on the Greek layout) and its «Κατασκευαστής» filter.
/* global PerformanceObserver, document */
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.beforeEach(({ page }) => page.addInitScript(() => localStorage.setItem('lang', 'el')));
const rows = '.search-results li, .search-best';

test('«ρτχ 5060» shows the results for «rtx 5060», says so, and «Ψάξε ακριβώς» turns it off', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/search?q=' + encodeURIComponent('ρτχ 5060'));
  const banner = page.locator('.search-typo:not([aria-hidden])');
  await expect(banner).toBeVisible({ timeout: 20_000 });
  await expect(banner).toContainText('«ρτχ 5060»');
  await expect(banner).toContainText('«rtx 5060»');
  await expect(page.locator('main h1')).toContainText('rtx 5060');
  expect(await page.locator(rows).count()).toBeGreaterThan(0);
  await banner.getByRole('link', { name: /Ψάξε ακριβώς/ }).click();
  await expect(page).toHaveURL(/exact=1/);
  await expect(page.locator('.search-none')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.search-typo')).toHaveCount(0);
});

test('a Latin query, and a Greek query with no Latin reading either, show no banner', async ({ page }) => {
  await page.goto('/search?q=rtx+5060');
  await expect(page.locator(rows).first()).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.search-typo')).toHaveCount(0);
  await page.goto('/search?q=' + encodeURIComponent('αβγδε'));
  await expect(page.locator('.search-none')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.search-typo')).toHaveCount(0);
});

for (const [width, q] of [[1440, 'ρτχ 5060'], [360, 'ρτχ 5060'], [1440, 'logitech'], [360, 'logitech'], [1440, 'κάρτα γραφικών zzqx'], [1440, 'οθόνη samsung'], [360, 'αβγδε']] as const)
test(`nothing moves when the results arrive: «${q}» at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 });
  await page.addInitScript(() => {
    (window as unknown as { __cls: number }).__cls = 0;
    new PerformanceObserver((list) => { for (const e of list.getEntries() as unknown as { value: number; hadRecentInput: boolean }[]) if (!e.hadRecentInput) (window as unknown as { __cls: number }).__cls += e.value; }).observe({ type: 'layout-shift', buffered: true });
  });
  await page.goto('/search?q=' + encodeURIComponent(q));
  await expect(page.locator('.search-results li, .search-best, .search-none').first()).toBeVisible({ timeout: 20_000 });
  await page.waitForTimeout(800);
  expect(await page.evaluate(() => (window as unknown as { __cls: number }).__cls)).toBeLessThan(0.02);
});

test('«Κατασκευαστής»: counts every maker of the results, keeps the ticked ones, and is absent where names carry no maker', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/search?q=b850&cat=mobo');
  const makers = page.locator('fieldset', { has: page.locator('legend', { hasText: 'Κατασκευαστής' }) });
  await expect(makers).toBeVisible({ timeout: 20_000 });
  const first = makers.getByRole('checkbox').first();
  const label = (await first.locator('xpath=ancestor::label').innerText()).split('\n')[0].trim();
  await first.check();
  await expect(page).toHaveURL(/maker=/);
  await expect(page.locator('.search-result-name').first()).toBeVisible();
  const names = await page.locator('.search-result-name').allInnerTexts();
  expect(names.length).toBeGreaterThan(0);
  for (const n of names) expect(n.toLowerCase().startsWith(label.toLowerCase())).toBe(true);
  expect(await makers.getByRole('checkbox').count()).toBeGreaterThan(1); // the other makers stay to be ticked too
  await page.goto('/search?q=rtx+5060&cat=gpu');
  await expect(page.locator(rows).first()).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('legend', { hasText: 'Κατασκευαστής' })).toHaveCount(0);
});

for (const theme of ['dark', 'light'] as const)
  test(`the banner and the maker filter fit at 360 px, ${theme}`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    await page.addInitScript((t) => localStorage.setItem('theme', t), theme);
    await page.goto('/search?q=' + encodeURIComponent('ρτχ 5060'));
    await expect(page.locator('.search-typo:not([aria-hidden])')).toBeVisible({ timeout: 20_000 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    await page.goto('/search?q=b850&cat=mobo');
    await page.getByRole('button', { name: /Φίλτρα/ }).click();
    await expect(page.locator('legend', { hasText: 'Κατασκευαστής' })).toBeVisible({ timeout: 20_000 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  });

for (const theme of ['dark', 'light'] as const)
  test(`axe: the typo banner and the maker filter, ${theme}`, async ({ page }) => {
    await page.addInitScript((t) => localStorage.setItem('theme', t), theme);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/search?q=' + encodeURIComponent('ρτχ 5060'));
    await expect(page.locator('.search-typo:not([aria-hidden])')).toBeVisible({ timeout: 20_000 });
    await expect(page.locator('legend', { hasText: 'Κατασκευαστής' })).toBeVisible();
    await page.waitForLoadState('networkidle');
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(400);
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    const bad = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`);
    expect(bad, bad.join(', ')).toEqual([]);
  });
