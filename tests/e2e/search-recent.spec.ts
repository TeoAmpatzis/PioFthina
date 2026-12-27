// The search box's completions and «Πρόσφατα» (pfSearches:v1): what is remembered, how it is removed, keyboard and a phone.
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

test.beforeEach(({ page }) => page.addInitScript(() => localStorage.getItem('lang') ?? localStorage.setItem('lang', 'el')));
const KEY = 'pfSearches:v1';
const stored = (page: Page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null') as { v: number; items: string[] } | null, KEY);
const seed = (page: Page, items: string[]) => page.addInitScript(([k, v]) => localStorage.getItem(k) ?? localStorage.setItem(k, v), [KEY, JSON.stringify({ v: 1, items })]);
const box = (page: Page) => page.locator('input[role=combobox]:visible').first();
/** On a phone the header holds a field that opens the search panel; its box takes focus there. */
const reach = async (page: Page) => {
  if ((page.viewportSize()?.width ?? 1440) < 768) await page.getByRole('button', { name: /Ψάξε προϊόν/ }).first().click();
  await expect(box(page)).toBeVisible();
  await box(page).focus();
};
const list = (page: Page) => page.locator('[role=listbox]:visible');

test('a search sent with Enter is remembered; the empty box then offers it, and a free link visit is not remembered', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/gpu');
  expect(await stored(page)).toBeNull();
  await box(page).fill('rtx 5060');
  await box(page).press('Enter');
  await expect(page).toHaveURL(/\/search\?q=rtx%205060/);
  expect((await stored(page))?.items).toEqual(['rtx 5060']);
  await page.goto('/search?q=ryzen');
  expect((await stored(page))?.items).toEqual(['rtx 5060']); // arriving by an address is not a search from the box
  await box(page).focus();
  await expect(list(page).getByRole('option', { name: 'rtx 5060', exact: true })).toBeVisible();
  await expect(box(page)).toHaveValue('ryzen'); // the field keeps the searched words, and the recent ones still show
  await page.getByRole('button', { name: 'Καθαρισμός πρόσφατων αναζητήσεων' }).click();
  expect(await stored(page)).toBeNull();
  await expect(list(page).getByRole('option', { name: 'rtx 5060', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Καθαρισμός πρόσφατων αναζητήσεων' })).toHaveCount(0);
});

test('«Καθαρισμός» is reached with Tab, clears with Enter, and focus returns to the box', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await seed(page, ['one', 'two']);
  await page.goto('/gpu');
  await box(page).focus();
  await box(page).press('Tab');
  await expect(page.getByRole('button', { name: 'Καθαρισμός πρόσφατων αναζητήσεων' })).toBeFocused();
  await page.keyboard.press('Enter');
  expect(await stored(page)).toBeNull();
  await expect(box(page)).toBeFocused();
});

test('picking a model or a category from the list is not a search; an empty box with nothing recent opens nothing', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/gpu');
  await box(page).focus();
  await expect(list(page)).toHaveCount(0);
  await box(page).fill('rtx 5060');
  await list(page).getByRole('option').filter({ hasText: /από/ }).first().click();
  await expect(page).toHaveURL(/\/[a-z]+\/[^/]+$/);
  expect(await stored(page)).toBeNull();
});

test('✕ removes one search with the pointer, Delete with the keyboard; the arrows reach them and Enter runs one', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await seed(page, ['one', 'two', 'three']);
  await page.goto('/gpu');
  await box(page).focus();
  await expect(list(page).getByRole('option')).toHaveCount(3);
  await list(page).getByRole('option', { name: 'two' }).locator('[title="Αφαίρεσε την αναζήτηση"]').click();
  expect((await stored(page))?.items).toEqual(['one', 'three']);
  await page.mouse.move(0, 0); // the row that slid under the pointer would otherwise become the active one
  await box(page).press('ArrowDown');
  await box(page).press('Delete');
  expect((await stored(page))?.items).toEqual(['three']);
  await box(page).press('ArrowDown');
  await box(page).press('Enter');
  await expect(page).toHaveURL(/\/search\?q=three/);
  expect((await stored(page))?.items).toEqual(['three']);
});

test('typing offers completions of the last word; one opens the search and is remembered', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/gpu');
  await box(page).fill('ryzen 7 98');
  const group = list(page).getByRole('group', { name: 'Αναζητήσεις' });
  await expect(group.getByRole('option').first()).toBeVisible({ timeout: 20_000 });
  const text = (await group.getByRole('option').first().innerText()).trim();
  expect(text.startsWith('ryzen 7 98')).toBe(true);
  await group.getByRole('option').first().click();
  await expect(page).toHaveURL(/\/search\?q=ryzen%207%209/);
  expect((await stored(page))?.items).toEqual([text]);
});

test('on a phone the header field opens the recent searches too', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await seed(page, ['rtx 5060']);
  await page.goto('/');
  await reach(page);
  await expect(list(page).getByRole('option', { name: 'rtx 5060' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
});

for (const [width, theme] of [[1440, 'dark'], [1440, 'light'], [360, 'dark'], [360, 'light']] as const)
  test(`axe: the open popup, empty with recent and typing, ${width}px ${theme}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 780 });
    await page.addInitScript((t) => localStorage.setItem('theme', t), theme);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await seed(page, ['rtx 5060', 'corsair 32gb ddr5']);
    await page.goto('/gpu');
    const scan = async () => {
      await page.waitForTimeout(300);
      const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
      const bad = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(' | ')}`);
      expect(bad, bad.join(', ')).toEqual([]);
    };
    await reach(page);
    await expect(list(page).getByRole('option')).toHaveCount(2);
    await scan();
    await box(page).fill('ryzen 7 98');
    await expect(list(page).getByRole('group', { name: 'Αναζητήσεις' })).toBeVisible({ timeout: 20_000 });
    await scan();
  });
