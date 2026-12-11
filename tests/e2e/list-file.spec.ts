// My list: the list as a file (download in «Στείλε τη λίστα σε άλλη συσκευή», load from there or from the empty page).
import AxeBuilder from '@axe-core/playwright';
import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

test.beforeEach(({ page }) => page.addInitScript(() => localStorage.getItem('lang') ?? localStorage.setItem('lang', 'el')));

const KEY = 'pfList:v1';
const stored = async (page: Page) => JSON.parse((await page.evaluate((k) => localStorage.getItem(k), KEY)) ?? '{"items":[]}') as { items: { cat: string; slug: string; savedAt: string; savedPrice: number }[] };
async function firstGpu(page: Page) {
  await page.goto('/gpu');
  const link = page.locator('[data-product-link]').first();
  await expect(link).toBeVisible();
  return (await link.getAttribute('href'))!.split('/')[2];
}
const file = (items: unknown) => ({ name: 'list.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ app: 'PioFthina', v: 1, items })) });
const dialog = (page: Page) => page.locator('dialog[open]');

test('the downloaded file holds the list with its dates and prices', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const items = [{ cat: 'gpu', slug: 'no-such-card-1', savedAt: '2026-11-18', savedPrice: 321.5 }, { cat: 'cpu', slug: 'no-such-cpu', savedAt: '2026-10-02', savedPrice: 99 }];
  await page.addInitScript(([k, v]) => localStorage.getItem(k) ?? localStorage.setItem(k, v), [KEY, JSON.stringify({ v: 1, items })]);
  await page.goto('/list');
  await page.getByRole('button', { name: /Στείλ.+ τη σε άλλη συσκευή/ }).first().click();
  const download = page.waitForEvent('download');
  await dialog(page).getByRole('button', { name: 'Κατέβασε αρχείο λίστας' }).click();
  const d = await download;
  expect(d.suggestedFilename()).toMatch(/^piofthina-list-\d{4}-\d{2}-\d{2}\.json$/);
  expect(JSON.parse(readFileSync((await d.path())!, 'utf8'))).toMatchObject({ app: 'PioFthina', v: 1, items });
});

test('an empty page loads a file: the product appears with the file\'s date and price, and a repeat adds nothing', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const slug = await firstGpu(page);
  await page.goto('/list');
  await page.getByRole('button', { name: 'Έχω λίστα σε άλλη συσκευή' }).click();
  await expect(dialog(page).getByRole('heading', { name: 'Φόρτωσε τη λίστα από άλλη συσκευή' })).toBeVisible();
  await expect(dialog(page).getByRole('button', { name: 'Κατέβασε αρχείο λίστας' })).toHaveCount(0);
  const input = dialog(page).locator('input[type=file]');
  await input.setInputFiles(file([{ cat: 'gpu', slug, savedAt: '2026-10-01', savedPrice: 9999 }]));
  await expect(dialog(page).getByRole('status')).toHaveText('Προστέθηκαν: 1'); // the dialog outlives the page's switch from empty to full
  expect((await stored(page)).items).toEqual([{ cat: 'gpu', slug, savedAt: '2026-10-01', savedPrice: 9999 }]);
  await input.setInputFiles(file([{ cat: 'gpu', slug, savedAt: '2026-10-01', savedPrice: 9999 }]));
  await expect(dialog(page).getByRole('status')).toHaveText('Δεν προστέθηκε τίποτα · Υπήρχαν ήδη: 1');
  await dialog(page).getByRole('button', { name: 'Κλείσιμο' }).click();
  await expect(page.locator(`[data-list-item="gpu/${slug}"]`)).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused(); // the «Έχω λίστα…» button that opened the dialog is gone
  await expect(page.locator('[data-list-count]').first()).toHaveText('1'); // the header badge followed the import through the store's event
});

test('a file that is not a list, or is too big, changes nothing and says so', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/list');
  await page.getByRole('button', { name: 'Έχω λίστα σε άλλη συσκευή' }).click();
  const input = dialog(page).locator('input[type=file]');
  await input.setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"hello":1}') });
  await expect(dialog(page).getByRole('status')).toContainText('δεν είναι λίστα του PioFthina');
  await input.setInputFiles({ name: 'big.json', mimeType: 'application/json', buffer: Buffer.alloc(70 * 1024, 32) });
  await expect(dialog(page).getByRole('status')).toContainText('πολύ μεγάλο');
  expect(await stored(page)).toEqual({ items: [] });
});

for (const theme of ['dark', 'light'] as const)
  test(`both dialogs fit at 360 px and pass axe, ${theme}`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    await page.addInitScript((t) => localStorage.setItem('theme', t), theme);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/list');
    await page.getByRole('button', { name: 'Έχω λίστα σε άλλη συσκευή' }).click();
    await expect(dialog(page)).toBeVisible();
    await dialog(page).locator('input[type=file]').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('nope') });
    await expect(dialog(page).getByRole('status')).toContainText('δεν είναι λίστα');
    for (const step of [0, 1]) {
      if (step === 1) {
        await dialog(page).getByRole('button', { name: 'Κλείσιμο' }).click();
        await page.evaluate(() => localStorage.setItem('pfList:v1', JSON.stringify({ v: 1, items: [{ cat: 'gpu', slug: 'x', savedAt: '2026-11-18', savedPrice: 5 }] })));
        await page.reload();
        await page.getByRole('button', { name: /Στείλ.+ τη σε άλλη συσκευή/ }).first().click();
        await expect(dialog(page).getByRole('button', { name: 'Κατέβασε αρχείο λίστας' })).toBeVisible();
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
      const { violations } = await new AxeBuilder({ page }).include('dialog[open]').withTags(['wcag2a', 'wcag2aa']).analyze();
      const bad = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(' | ')}`);
      expect(bad, bad.join(', ')).toEqual([]);
    }
  });
