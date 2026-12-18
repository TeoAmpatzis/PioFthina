// "My list" → «Σύγκρινε τα επιλεγμένα»: tick 2 to 4 saved products of one category, open them in the comparison. The comparison
// opens as a shared link, so the visitor's own compare tray is never written.
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

test.beforeEach(({ page }) => page.addInitScript(() => localStorage.getItem('lang') ?? localStorage.setItem('lang', 'el')));

const KEY = 'pfList:v1';
const slugs = async (page: Page, cat: string, n: number) => {
  await page.goto(`/${cat}`);
  const links = page.locator('[data-product-link]');
  await expect(links.first()).toBeVisible({ timeout: 20_000 });
  return (await links.evaluateAll((els, k) => els.slice(0, k).map((e) => e.getAttribute('href')!.split('/')[2]), n)) as string[];
};
const seed = (page: Page, items: { cat: string; slug: string }[]) =>
  page.addInitScript(([k, v]) => localStorage.setItem(k, v), [KEY, JSON.stringify({ v: 1, items: items.map((i) => ({ ...i, savedPrice: 100, savedAt: '2026-11-18' })) })]);
/** The selection card that is on screen (the page holds two, one per width). */
const card = (page: Page) => page.locator('.list-sel:visible');
const box = (page: Page, cat: string, slug: string) => page.locator(`[data-list-item="${cat}/${slug}"] input[type=checkbox]`);

test('2 to 4 products of one category open in the comparison; a mixed pick does not; the tray stays untouched', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const gpus = await slugs(page, 'gpu', 2);
  const [cpu] = await slugs(page, 'cpu', 1);
  await seed(page, [...gpus.map((slug) => ({ cat: 'gpu', slug })), { cat: 'cpu', slug: cpu }, { cat: 'gpu', slug: 'no-such-card-0' }]);
  await page.goto('/list');
  await expect(page.locator('[data-list-item]')).toHaveCount(4);
  const compare = card(page).getByRole('button', { name: 'Σύγκρινε τα επιλεγμένα' });
  await expect(card(page)).toContainText('Επίλεξε προϊόντα για σύγκριση');
  await expect(compare).toBeDisabled();
  // A product that is gone cannot be ticked.
  await expect(box(page, 'gpu', 'no-such-card-0')).toBeDisabled();
  // One product, then a mixed pick: still not enough.
  await box(page, 'gpu', gpus[0]).check();
  await expect(card(page)).toContainText('1 επιλεγμένο');
  await expect(compare).toBeDisabled();
  await box(page, 'cpu', cpu).check();
  await expect(card(page)).toContainText('2 επιλεγμένα · από 2 κατηγορίες');
  await expect(card(page)).toContainText('Διάλεξε 2 έως 4 της ίδιας κατηγορίας.');
  await expect(compare).toBeDisabled();
  // Two GPUs: the button opens them.
  await box(page, 'cpu', cpu).uncheck();
  await box(page, 'gpu', gpus[1]).check();
  await expect(compare).toBeEnabled();
  const before = await page.evaluate(() => localStorage.getItem('pfCompare:v1'));
  await compare.click();
  await expect(page).toHaveURL(/\/compare\?v=1&cat=gpu&items=/);
  await expect(page.locator('[data-compare-table] thead th')).toHaveCount(3, { timeout: 20_000 });
  await expect(page.getByText('Κοινή σύγκριση').or(page.getByText('Shared comparison'))).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('pfCompare:v1'))).toBe(before);
});

test('the selection survives a sort and goes with a removed product', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const gpus = await slugs(page, 'gpu', 2);
  await seed(page, gpus.map((slug) => ({ cat: 'gpu', slug })));
  await page.goto('/list');
  await box(page, 'gpu', gpus[0]).check();
  await box(page, 'gpu', gpus[1]).check();
  await page.locator('.list-sort select').selectOption('cheap');
  await expect(box(page, 'gpu', gpus[0])).toBeChecked();
  await expect(card(page)).toContainText('2 επιλεγμένα');
  await page.locator(`[data-list-item="gpu/${gpus[1]}"]`).getByRole('button', { name: /^Αφαίρεση από τη λίστα/ }).click();
  await expect(card(page)).toContainText('1 επιλεγμένο');
  await card(page).getByRole('button', { name: 'Καθάρισε την επιλογή' }).click();
  await expect(card(page)).toContainText('Επίλεξε προϊόντα για σύγκριση');
});

test('a shared list has no checkboxes', async ({ page }) => {
  const gpus = await slugs(page, 'gpu', 2);
  await page.goto(`/list?v=1&items=${encodeURIComponent(gpus.map((s) => `gpu:${s}`).join(','))}`);
  await expect(page.locator('[data-list-item]').first()).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('[data-list-item] input[type=checkbox]')).toHaveCount(0);
  await expect(page.locator('.list-sel')).toHaveCount(0);
});

for (const [w, h] of [[360, 780], [1440, 900]] as const)
  for (const theme of ['dark', 'light'] as const)
    test(`the selection card and the checkboxes fit, ${w}px ${theme}`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await page.addInitScript((t) => localStorage.setItem('theme', t), theme);
      const gpus = await slugs(page, 'gpu', 2);
      await seed(page, gpus.map((slug) => ({ cat: 'gpu', slug })));
      await page.goto('/list');
      await expect(page.locator('[data-list-item]')).toHaveCount(2);
      await expect(card(page)).toHaveCount(1);
      await box(page, 'gpu', gpus[0]).check();
      const hit = await page.locator(`[data-list-item="gpu/${gpus[0]}"] .list-check`).boundingBox();
      if (w < 768) expect(hit!.width).toBeGreaterThanOrEqual(43.99); // sub-pixel rounding, see 21bbe7b1
      expect(hit!.height).toBeGreaterThanOrEqual(43.99);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
      const cardBox = await card(page).boundingBox();
      expect(cardBox!.x + cardBox!.width).toBeLessThanOrEqual(w + 0.5);
    });

test('on a long list the card stays in view: tick the last two rows and compare without scrolling back', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const gpus = await slugs(page, 'gpu', 8);
  expect(gpus.length).toBe(8);
  await seed(page, gpus.map((slug) => ({ cat: 'gpu', slug })));
  await page.goto('/list');
  await expect(page.locator('[data-list-item]')).toHaveCount(8);
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await box(page, 'gpu', gpus[6]).check();
  await box(page, 'gpu', gpus[7]).check();
  const compare = card(page).getByRole('button', { name: 'Σύγκρινε τα επιλεγμένα' });
  await expect(compare).toBeInViewport();
  await compare.click();
  await expect(page).toHaveURL(/\/compare\?v=1&cat=gpu&items=/);
});

for (const [w, h] of [[390, 844], [1440, 900]] as const)
  for (const theme of ['dark', 'light'] as const)
    test(`axe: a list with a ticked row (the checkboxes and the card), ${w}px ${theme}`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await page.addInitScript((t) => localStorage.setItem('theme', t), theme);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      const gpus = await slugs(page, 'gpu', 2);
      await seed(page, gpus.map((slug) => ({ cat: 'gpu', slug })));
      await page.goto('/list');
      await expect(page.locator('[data-list-item]')).toHaveCount(2);
      await box(page, 'gpu', gpus[0]).check();
      await page.waitForLoadState('networkidle');
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(400);
      const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
      const bad = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`);
      expect(bad, bad.join(', ')).toEqual([]);
    });

test("«Βάλ' τα στο PC Builder»: a part per slot opens as a shared build; two of one slot or a monitor do not", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const [gpu] = await slugs(page, 'gpu', 1);
  const [cpu] = await slugs(page, 'cpu', 1);
  const [mon] = await slugs(page, 'monitor', 1);
  const [ram1, ram2] = await slugs(page, 'ram', 2);
  await seed(page, [{ cat: 'gpu', slug: gpu }, { cat: 'cpu', slug: cpu }, { cat: 'monitor', slug: mon }, { cat: 'ram', slug: ram1 }, { cat: 'ram', slug: ram2 }]);
  await page.goto('/list');
  await expect(page.locator('[data-list-item]')).toHaveCount(5);
  const go = card(page).getByRole('button', { name: "Βάλ' τα στο PC Builder" });
  await expect(go).toBeDisabled();
  await box(page, 'monitor', mon).check();
  await expect(go).toBeDisabled();
  await expect(card(page)).toContainText('δεν υποστηρίζονται στο PC Builder');
  await box(page, 'monitor', mon).uncheck();
  await box(page, 'ram', ram1).check();
  await box(page, 'ram', ram2).check();
  await expect(go).toBeDisabled();
  await expect(card(page)).toContainText('Ένα εξάρτημα ανά θέση');
  await box(page, 'ram', ram2).uncheck();
  await box(page, 'gpu', gpu).check();
  await box(page, 'cpu', cpu).check();
  await expect(go).toBeEnabled();
  const before = await page.evaluate(() => localStorage.getItem('pcBuild'));
  await go.click();
  await expect(page).toHaveURL(/\/builder\?v=2&/);
  for (const l of ['cpu', 'gpu', 'ram']) expect(new URL(page.url()).searchParams.get(l)).toBeTruthy();
  await expect(page.locator('.builder-shared-banner')).toBeVisible({ timeout: 20_000 });
  // Every part resolved: none is «no longer sold», and each ticked slot holds a part.
  await expect(page.locator('[data-gone-row], [data-gone-part], [data-gone]')).toHaveCount(0);
  for (const l of ['cpu', 'gpu', 'ram']) await expect(page.locator(`.builder-part[data-line="${l}"]:not([data-empty])`)).toHaveCount(1);
  expect(await page.evaluate(() => localStorage.getItem('pcBuild'))).toBe(before);
});

test('two saved drives open as the first and the second drive of the build', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const [d1, d2] = await slugs(page, 'storage', 2);
  await seed(page, [{ cat: 'storage', slug: d1 }, { cat: 'storage', slug: d2 }]);
  await page.goto('/list');
  await box(page, 'storage', d1).check();
  await box(page, 'storage', d2).check();
  await card(page).getByRole('button', { name: "Βάλ' τα στο PC Builder" }).click();
  await expect(page).toHaveURL(/\/builder\?v=2&/);
  const q = new URL(page.url()).searchParams;
  expect(q.get('storage')).toBeTruthy();
  expect(q.get('storage2')).toBeTruthy();
  expect(q.get('storage')).not.toBe(q.get('storage2'));
  await expect(page.locator('.builder-shared-banner')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('[data-gone-row], [data-gone-part], [data-gone]')).toHaveCount(0);
  await expect(page.locator('.builder-part[data-line="storage"]:not([data-empty])')).toHaveCount(1);
});
