// "My list" (Task 3.4): the heart on a catalogue row and on the product page, the list page, the share link (read-only until
// the button), the "↓N" badge, and how little the list loads (no model chunk with an empty list, at most 12 with a full one).
/* global document, navigator */
import { expect, test, type Page } from '@playwright/test';

test.beforeEach(({ page }) => page.addInitScript(() => localStorage.getItem('lang') ?? localStorage.setItem('lang', 'el')));

const KEY = 'pfList:v1';
const stored = (page: Page) => page.evaluate((k) => localStorage.getItem(k), KEY);
const chunkRequests = (page: Page) => {
  const seen: string[] = [];
  page.on('request', (r) => /\/data\/[a-z]+\/model\/\d{3}\.json/.test(r.url()) && seen.push(new URL(r.url()).pathname));
  return seen;
};
/** The first catalogue row of /gpu: its address slug. */
async function firstGpu(page: Page) {
  await page.goto('/gpu');
  const link = page.locator('[data-product-link]').first();
  await expect(link).toBeVisible();
  return (await link.getAttribute('href'))!.split('/')[2];
}
const seed = (page: Page, items: { cat: string; slug: string; savedPrice: number }[]) =>
  page.addInitScript(([k, v]) => localStorage.setItem(k, v), [KEY, JSON.stringify({ v: 1, items: items.map((i) => ({ ...i, savedAt: '2026-11-18' })) })]);
const fake = (n: number) => Array.from({ length: n }, (_, i) => ({ cat: 'gpu', slug: `no-such-card-${i}`, savedPrice: 100 }));

test('the heart on a row saves the product; the list page shows it and keeps it after a reload', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const slug = await firstGpu(page);
  const heart = page.locator(`[data-heart="gpu/${slug}"]`).first();
  await expect(heart).toHaveAttribute('aria-pressed', 'false');
  expect(await heart.getAttribute('title')).toContain('Πρόσθεσε στη λίστα μου');
  await heart.click();
  await expect(heart).toHaveAttribute('aria-pressed', 'true');
  expect(JSON.parse((await stored(page))!)).toMatchObject({ v: 1, items: [{ cat: 'gpu', slug }] });
  await page.getByRole('link', { name: 'Η λίστα μου' }).click();
  await expect(page).toHaveURL(/\/list$/);
  await expect(page.getByRole('heading', { name: 'Η λίστα μου', level: 1 })).toBeVisible();
  await expect(page.getByText('Η λίστα σου ζει μόνο σε αυτόν τον browser. Αν καθαρίσεις τα δεδομένα του, χάνεται.')).toBeVisible();
  const row = page.locator(`[data-list-item="gpu/${slug}"]`);
  await expect(row).toBeVisible();
  await expect(row.locator('[data-change="same"]')).toHaveText('Ίδια τιμή από τότε που το αποθήκευσες');
  await page.reload();
  await expect(page.locator('[data-list-item]')).toHaveCount(1);
  await page.getByRole('button', { name: /^Αφαίρεση από τη λίστα/ }).click();
  await expect(page.getByText('Η λίστα σου είναι άδεια. Πάτα την καρδιά σε ένα προϊόν για να το κρατήσεις εδώ.')).toBeVisible();
  expect(JSON.parse((await stored(page))!).items).toEqual([]);
});

test('the heart on the product page toggles the same list', async ({ page }) => {
  const slug = await firstGpu(page);
  await page.goto(`/gpu/${slug}`);
  const heart = page.locator('[data-heart-slot] button');
  await expect(heart).toHaveAttribute('aria-pressed', 'false');
  expect((await heart.boundingBox())!.width).toBeGreaterThanOrEqual(44);
  await heart.click();
  await expect(heart).toHaveAttribute('aria-pressed', 'true');
  expect(JSON.parse((await stored(page))!).items[0]).toMatchObject({ cat: 'gpu', slug });
  await heart.click();
  await expect(heart).toHaveAttribute('aria-pressed', 'false');
});

test('a share link opens the list read-only and saves nothing until the button is pressed', async ({ page }) => {
  const slug = await firstGpu(page);
  await page.evaluate(() => localStorage.removeItem('pfList:v1'));
  await page.goto(`/list?items=gpu:${slug}`);
  await expect(page.getByText(/μια λίστα που σου έστειλαν, μόνο για ανάγνωση/)).toBeVisible();
  await expect(page.locator('[data-list-item]')).toHaveCount(1);
  await expect(page.locator('[data-list-item]').getByRole('button')).toHaveCount(0); // no remove button on someone else's list
  await expect(page.locator('[data-list-item] .ui-num').first()).toBeVisible(); // the price loaded
  expect(await stored(page)).toBeNull();
  await page.getByRole('button', { name: 'Πρόσθεσέ τα στη λίστα μου' }).click();
  await expect(page).toHaveURL(/\/list$/);
  expect(JSON.parse((await stored(page))!).items).toHaveLength(1);
  await expect(page.locator('[data-list-item]')).toHaveCount(1);
});

test('"add them to my list" only adds: an item saved under the slug a shared link reaches by alias is never removed', async ({ page }) => {
  await page.goto('/gpu');
  await expect(page.locator('[data-product-link]').nth(1)).toBeVisible();
  const slugs = await page.locator('[data-product-link]').evaluateAll((a) => a.slice(0, 2).map((x) => x.getAttribute('href')!.split('/')[2]));
  const [a, b] = slugs;
  await page.route('**/data/aliases.json*', async (route) => {
    const { builtAt } = await (await page.request.get('/data/manifest.json')).json();
    await route.fulfill({ json: { v: 1, builtAt, cats: { gpu: [{ oldKey: 'fixtureoldgpu', oldSlug: 'fixture-old-gpu', newKey: a, newSlug: a }] } } });
  });
  await seed(page, [{ cat: 'gpu', slug: a, savedPrice: 100000 }]);
  // the link names a by its old address and b by its own; a is already saved
  await page.goto(`/list?items=gpu:fixture-old-gpu,gpu:${b}`);
  await expect(page.locator('[data-list-item]')).toHaveCount(2);
  await expect(page.locator('[data-list-item] .ui-num').first()).toBeVisible();
  await page.getByRole('button', { name: 'Πρόσθεσέ τα στη λίστα μου' }).click();
  await expect(page).toHaveURL(/\/list$/);
  const slugsNow = JSON.parse((await stored(page))!).items.map((i: { slug: string }) => i.slug);
  expect(slugsNow).toEqual([b, a]);
});

test('the share button copies a link that holds only the addresses', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const slug = await firstGpu(page);
  await seed(page, [{ cat: 'gpu', slug, savedPrice: 100000 }]);
  await page.goto('/list');
  await page.getByRole('button', { name: 'Αντιγραφή συνδέσμου κοινοποίησης' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Ο σύνδεσμος αντιγράφηκε.' })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`${new URL(page.url()).origin}/list?items=gpu:${slug}`);
});

test('an invalid share link says so and shows no one else’s list', async ({ page }) => {
  await page.goto('/list?items=toaster:a');
  await expect(page.getByRole('alert')).toHaveText('Ο σύνδεσμος κοινοποίησης δεν είναι έγκυρος.');
  await expect(page.getByText('Η λίστα σου είναι άδεια.')).toBeVisible();
  expect(await stored(page)).toBeNull();
});

test('/list is noindex and no other page is; it is not in the sitemap', async ({ page }) => {
  await page.goto('/list');
  await expect(page.locator('meta[name="robots"][content="noindex"]')).toHaveCount(1);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole('link', { name: 'Προσφορές' }).first().click();
  await expect(page).toHaveURL(/\/deals$/);
  await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
  expect(await (await page.request.get('/sitemap-pages.xml')).text()).not.toContain('/list');
  expect(await (await page.request.get('/list/index.html')).text()).toContain('<meta name="robots" content="noindex" />');
});

test('a product that got cheaper shows its count and a price-drop dot in the header and the bottom bar, and the page says by how much', async ({ page }) => {
  const slug = await firstGpu(page);
  await seed(page, [{ cat: 'gpu', slug, savedPrice: 100000 }]);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await expect(page.locator('header [data-list-count]')).toHaveText('1');
  await expect(page.locator('header [data-list-drops]')).toHaveCount(1);
  await page.setViewportSize({ width: 360, height: 800 });
  const tab = page.locator('nav a[href="/list"]');
  await expect(tab.locator('[data-list-count]')).toHaveText('1');
  await expect(tab.locator('[data-list-drops]')).toHaveCount(1);
  expect((await tab.boundingBox())!.height).toBeGreaterThanOrEqual(43.9);
  await expect(page.locator('nav').getByText('Αναζήτηση')).toHaveCount(0); // the temporary search tab is gone
  await tab.click();
  await expect(page.locator('[data-list-item] [data-change="down"]')).toContainText('↓');
  await expect(page.locator('[data-list-item] [data-change="down"]')).toContainText('από τότε που το αποθήκευσες');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('an empty list loads no model chunk on any page', async ({ page }) => {
  const seen = chunkRequests(page);
  await page.goto('/');
  await page.goto('/gpu');
  await expect(page.locator('[data-product-link]').first()).toBeVisible();
  await page.waitForTimeout(1000);
  expect(seen).toEqual([]);
});

test('a full list loads at most 12 model chunks outside /list, and every item on /list', async ({ page }) => {
  await seed(page, fake(50));
  const seen = chunkRequests(page);
  await page.goto('/');
  await expect(page.locator('main h1').first()).toBeVisible();
  await page.waitForTimeout(2500);
  const home = new Set(seen);
  expect(home.size).toBeGreaterThan(0);
  expect(home.size).toBeLessThanOrEqual(12);
  await page.goto('/gpu');
  await expect(page.locator('[data-product-link]').first()).toBeVisible();
  await page.waitForTimeout(2500);
  // The gpu category's own list opens no model chunk; the 12 newest items' chunks are the same ones (cached) or the same count.
  expect(new Set(seen).size).toBeLessThanOrEqual(12);
  await page.goto('/list');
  await expect(page.locator('[data-list-item]')).toHaveCount(50);
  await expect(page.locator('[data-list-item]').getByText('Δεν πουλιέται πια')).toHaveCount(50, { timeout: 30_000 });
  console.log(`model chunks: home ${home.size}; the whole run with /list ${new Set(seen).size}`);
});

test('Remove on the list is undoable from the toast, and Undo puts the product back at its place', async ({ page }) => {
  const slug = await firstGpu(page);
  await seed(page, [{ cat: 'gpu', slug, savedPrice: 100 }, ...fake(2)]);
  await page.goto('/list');
  await expect(page.locator('[data-list-item]')).toHaveCount(3);
  await page.locator(`[data-list-item="gpu/${slug}"]:visible`).getByRole('button').filter({ has: page.locator('svg') }).last().click();
  await expect(page.locator('[data-list-item]')).toHaveCount(2);
  await page.locator('[data-toast-undo]').click();
  await expect(page.locator('[data-list-item]')).toHaveCount(3);
  expect(JSON.parse((await stored(page))!).items[0]).toMatchObject({ slug });
});

test('the 51st heart is refused with a message and nothing is pushed out', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const slug = await firstGpu(page);
  await seed(page, fake(50));
  await page.goto(`/gpu/${slug}`);
  const heart = page.locator('[data-heart-slot] button');
  await heart.click();
  await expect(heart).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('.ui-pop').getByText('Η λίστα σου έχει ήδη 50 προϊόντα. Αφαίρεσε ένα για να προσθέσεις άλλο.')).toBeVisible();
  const items = JSON.parse((await stored(page))!).items;
  expect(items).toHaveLength(50);
  expect(items.some((i: { slug: string }) => i.slug === slug)).toBe(false);
});

test('the toast does not take the focus, Ctrl+Z undoes it, and the tabs with nothing in them are not offered', async ({ page }) => {
  const slug = await firstGpu(page);
  await seed(page, [{ cat: 'gpu', slug, savedPrice: 100 }, ...fake(1)]);
  await page.goto('/list');
  const tabs = page.locator('.list-tabs button');
  await expect(tabs).toHaveCount(2); // All, Products: no PC builds, no Comparisons
  const remove = page.locator(`[data-list-item="gpu/${slug}"]:visible`).getByRole('button').filter({ has: page.locator('svg') }).last();
  await remove.focus();
  await remove.press('Enter');
  await expect(page.locator('[data-toast-undo]')).toBeVisible();
  expect(await page.evaluate(() => !!document.activeElement?.closest('[data-toast-undo]'))).toBe(false);
  await page.keyboard.press('Control+z');
  await expect(page.locator('[data-list-item]')).toHaveCount(2);
  await expect(page.locator('[data-toast-undo]')).toHaveCount(0);
});

test('the list link shows how many products are on the list, and a dot only when some got cheaper', async ({ page }) => {
  const slug = await firstGpu(page);
  await seed(page, [{ cat: 'gpu', slug, savedPrice: 1 }, ...fake(2)]);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await expect(page.locator('header [data-list-count]')).toHaveText('3');
  await expect(page.locator('header [data-list-drops]')).toHaveCount(0);
});
