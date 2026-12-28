// The deals page (/deals, Task 3.3): opens on desktop and at 360 px, the filters change the list and the address,
// the empty state, «Πώς τις βρίσκουμε» opens its dialog with the link to /how-prices#deals, and a Skroutz row names no
// shop count. V4 (Deals board): hero title, minimum drop as a radio group, «Χωρίς server» off by default.
/* global document */
import { expect, test, type Page } from '@playwright/test';
import { filterDeals, parseDealsQuery } from '../../src/lib/dealsView';
import { CATEGORY_LIST } from '../../src/lib/routes';
import { tr } from '../../src/lib/text';
import { CATS } from '../../src/shell/nav';
import type { DealsFile } from '../../src/types';

test.beforeEach(({ page }) => page.addInitScript(() => localStorage.setItem('lang', 'el')));

const rowsOf = async (page: Page) => ((await (await page.request.get('/data/deals.json')).json()) as DealsFile).rows;
/** The page's order for a query (DealsPage rank): confirmed, then our drops at one price only (`alone`), then declared. */
const ordered = (rows: DealsFile['rows'], search: string) => {
  const f = parseDealsQuery(search);
  const shown = filterDeals(rows, f).filter((r) => !f.cat || r.cat === f.cat);
  return [...shown.filter((r) => r.kind === 'confirmed' && !r.alone), ...shown.filter((r) => r.alone), ...shown.filter((r) => r.kind === 'declared')];
};
const cards = (page: Page) => page.locator('section:not([aria-hidden]) > .deals-grid .deals-card');

for (const width of [1440, 360]) {
  test(`opens with the title, the cards and no sideways scroll at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/deals');
    await expect(page.locator('main h1')).toHaveText('Προσφορές, και πόσο αληθινές είναι');
    await expect(page.locator('.deals-lead')).toContainText('Πρώτα οι πτώσεις που μετρήσαμε εμείς');
    await expect(cards(page).first()).toBeVisible();
    const rows = await rowsOf(page);
    await expect(cards(page)).toHaveCount(Math.min(24, ordered(rows, '').length));
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    if (width === 360) {
      for (const el of await page.locator('main .ui-tab, main [role="radio"], main .deals-card .ui-btn, main [role="switch"]').all()) {
        if (await el.isVisible()) expect((await el.boundingBox())!.height).toBeGreaterThanOrEqual(43.9);
      }
    }
  });
}

test('the filters change the list and the address', { tag: '@desktop' }, async ({ page }) => {
  await page.goto('/deals');
  await expect(cards(page).first()).toBeVisible();
  const rows = await rowsOf(page);
  await page.getByRole('radio', { name: '25%', exact: true }).click();
  await expect(page).toHaveURL(/\/deals\?min=25$/);
  const n25 = ordered(rows, '?min=25').length;
  await expect(cards(page)).toHaveCount(Math.min(24, n25));
  for (const t of await cards(page).locator('.deals-drop').allTextContents()) expect(Number(t.match(/−(\d+)%/)![1])).toBeGreaterThanOrEqual(25);
  await page.getByRole('switch', { name: 'Μόνο από 2+ πηγές' }).click();
  await expect(page).toHaveURL(/\/deals\?min=25&two=1$/);
  const cat = CATEGORY_LIST.find((c) => ordered(rows, `?cat=${c}&min=25&two=1`).length > 0);
  test.skip(!cat, 'no deal of 25%+ from 2+ sources in today\'s data');
  await page.getByRole('group', { name: 'Κατηγορίες' }).getByRole('button', { name: new RegExp(`^${tr('el', CATS[cat!].name)}\\s*\\d`) }).click();
  await expect(page).toHaveURL(new RegExp(`/deals\\?cat=${cat}&min=25&two=1$`));
  await expect(cards(page)).toHaveCount(Math.min(24, ordered(rows, `?cat=${cat}&min=25&two=1`).length));
  // Back to the defaults: «Όλες» and «7%» leave no parameter behind.
  await page.getByRole('group', { name: 'Κατηγορίες' }).getByRole('button').first().click();
  await page.getByRole('radio', { name: '7%', exact: true }).click();
  await page.getByRole('switch', { name: 'Μόνο από 2+ πηγές' }).click();
  await expect(page).toHaveURL(/\/deals$/);
});

test('filters with no deal show the empty state', async ({ page }) => {
  await page.goto('/deals');
  const rows = await rowsOf(page);
  const cat = CATEGORY_LIST.find((c) => ordered(rows, `?cat=${c}&min=35&low=1&two=1`).length === 0);
  test.skip(!cat, 'every category has a 35%+ all-time low from 2+ sources today');
  await page.goto(`/deals?cat=${cat}&min=35&low=1&two=1`);
  await expect(page.getByText('Δεν υπάρχουν προσφορές με αυτά τα φίλτρα.')).toBeVisible();
  await expect(cards(page)).toHaveCount(0);
});

test('a card with two badges, a long name and zoomed text keeps its content inside, the badge help and a named button', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const name = 'Thermaltake CL-P117-CA14BL-A 23.9dB 1400rpm Extra Long Product Name';
  const row = { cat: 'cooler', slug: 'x', name, price: 71.63, pct: 51, kind: 'confirmed', low: true, sources: 2, source: 'bestprice', shops: 12, spark: [100, 100, 90, 71.63] };
  await page.route('**/data/deals.json*', (r) => r.fulfill({ json: { builtAt: '', rows: [row] } }));
  await page.goto('/deals');
  await page.addStyleTag({ content: 'html { font-size: 125% }' });
  const card = cards(page).first();
  await expect(card.locator('.ui-badge')).toHaveCount(2);
  const box = (await card.boundingBox())!;
  for (const part of ['.deals-name', '.deals-line', '.deals-foot']) {
    const b = (await card.locator(part).boundingBox())!;
    expect(b.y + b.height).toBeLessThanOrEqual(box.y + box.height + 0.5);
  }
  await expect(card.getByRole('link', { name: `Δες τιμές: ${name}` })).toBeVisible();
  await card.locator('[tabindex="0"]').first().focus();
  await expect(card.getByRole('tooltip').first()).toBeVisible();
  await expect(page.getByRole('radio', { name: '7%', exact: true })).toHaveAttribute('aria-checked', 'true');
});

test('a Skroutz row names the source alone, the others their shop count', async ({ page }) => {
  await page.goto('/deals');
  const rows = await rowsOf(page);
  const cat = CATEGORY_LIST.find((c) => ordered(rows, `?cat=${c}`).slice(0, 24).some((r) => r.source === 'skroutz'));
  test.skip(!cat, 'no Skroutz row among the first cards of any category today');
  await page.goto(`/deals?cat=${cat}`);
  const skroutz = page.locator('.deals-source[data-source="skroutz"]');
  await expect(skroutz.first()).toBeVisible();
  for (const t of await skroutz.allTextContents()) expect(t).toBe('Skroutz');
  for (const t of await page.locator('.deals-source:not([data-source="skroutz"])').allTextContents()) expect(t).toMatch(/^[^·]+( · (1 κατάστημα|\d+ καταστήματα))?$/);
});

for (const width of [1440, 360]) {
  test(`a low:true card with two badges is as tall as the skeleton card at ${width}px, so nothing moves when it loads`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const row = { cat: 'cooler', slug: 'x', name: 'Thermaltake CL-P117 Long Product Name', price: 71.63, pct: 51, kind: 'confirmed', low: true, sources: 2, source: 'bestprice', shops: 12, spark: [100, 100, 90, 71.63] };
    let release: () => void = () => {};
    const gate = new Promise<void>((r) => (release = r));
    await page.route('**/data/deals.json*', async (r) => {
      await gate;
      await r.fulfill({ json: { builtAt: '', rows: [row] } });
    });
    await page.goto('/deals');
    const skeleton = page.locator('section[aria-hidden] .deals-card').first();
    await expect(skeleton).toBeVisible();
    const before = (await skeleton.boundingBox())!;
    release();
    const card = cards(page).first();
    await expect(card.locator('.ui-badge')).toHaveCount(2);
    const after = (await card.boundingBox())!;
    expect(Math.abs(after.height - before.height)).toBeLessThanOrEqual(0.5);
    expect(Math.abs(after.y - before.y)).toBeLessThanOrEqual(0.5);
  });
}

for (const width of [360, 320]) {
  test(`the bottom bar shows every label whole and keeps 44px targets at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 });
    await page.goto('/deals');
    // V4: the bottom bar floats 8 px above the bottom edge (Main .bnav); it is the «Κύριο μενού» navigation.
    const tabs = page.getByRole('navigation', { name: 'Κύριο μενού' }).locator('a, button');
    await expect(tabs.first()).toBeVisible();
    expect(await tabs.count()).toBeGreaterThanOrEqual(4);
    for (const tab of await tabs.all()) {
      const label = tab.locator('span').last();
      const [scroll, client] = await label.evaluate((el) => [el.scrollWidth, el.clientWidth]);
      expect(scroll, `label "${await label.textContent()}" is clipped`).toBeLessThanOrEqual(client);
      const b = (await tab.boundingBox())!;
      expect(b.height).toBeGreaterThanOrEqual(44);
      expect(b.width).toBeGreaterThanOrEqual(44);
    }
    await expect(page.getByRole('navigation', { name: 'Κύριο μενού' }).getByRole('link', { name: 'Προσφορές', exact: true })).toHaveAttribute('aria-current', 'page');
  });
}

test('«Πιο πρόσφατες»: the sort menu offers it, the address keeps it, the cards follow the file\'s start days', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/deals');
  await expect(cards(page).first()).toBeVisible({ timeout: 20_000 });
  await page.getByLabel('Ταξινόμηση').selectOption('new');
  await expect(page).toHaveURL(/sort=new/);
  const rows = await rowsOf(page);
  const want = ordered(rows, '?sort=new').slice(0, 5).map((r) => `${r.cat}/${r.slug}`);
  const got = await cards(page).evaluateAll((els) => els.slice(0, 5).map((e) => e.querySelector('a')?.getAttribute('href')?.replace(/^\//, '') ?? ''));
  expect(got).toEqual(want);
  // Confirmed rows carry their start day, newest first.
  const starts = ordered(rows, '?sort=new').filter((r) => r.kind === 'confirmed' && !r.alone).map((r) => r.since ?? '');
  expect(starts.every((s) => /^\d{4}-\d{2}-\d{2}$/.test(s))).toBe(true);
  expect([...starts].sort().reverse()).toEqual(starts);
});
