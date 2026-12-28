import { expect, test, type Page } from '@playwright/test';
import { GPU_RULES } from '../../src/lib/categoryRules';
import { decodeList } from '../../src/lib/data';
import { formatPrice } from '../../src/lib/format';
import { offerTotal, shownAmount, sortOffers } from '../../src/lib/offers';
import type { GpuListing, ListFile } from '../../src/types';
import { PUBLISHED } from './published';

const products = '[data-product-key]';

/** The published GPU offers, per model key, as the page decodes them. */
async function gpuModels(page: Page): Promise<Map<string, GpuListing[]>> {
  const file = (await (await page.request.get('/data/gpu/list.v2.json')).json()) as ListFile;
  const by = new Map<string, GpuListing[]>();
  for (const l of decodeList(file).latest.listings as GpuListing[]) {
    const k = GPU_RULES.modelKey(l);
    by.set(k, [...(by.get(k) ?? []), l]);
  }
  return by;
}
// V4: «15 από 91 μοντέλα», or «91 μοντέλα» when every model shows.
const counter = async (page: Page) => {
  const text = await page.locator('.catalogue-count').innerText();
  const m = text.match(/([\d.,]+)\D+([\d.,]+)/) ?? text.match(/([\d.,]+)()/);
  return m ? [Number(m[1].replace(/[.,]/g, '')), Number((m[2] || m[1]).replace(/[.,]/g, ''))] : null;
};

for (const width of [360, 1440]) {
  test.describe(`V3 category rows at ${width}px`, () => {
    test.beforeEach(async ({ page }) => page.setViewportSize({ width, height: 900 }));

    test('(a) a model whose cheapest offer has unknown shipping shows "+ shipping"', async ({ page }) => {
      const models = await gpuModels(page);
      // Narrow to that offer's price with the price range, so the model is on the first page.
      let found: { key: string; min: number; max: number } | null = null;
      for (const [key, ls] of models) {
        const first = sortOffers(ls)[0];
        const min = Math.floor(first.price);
        const max = Math.ceil(first.price);
        const shown = sortOffers(ls.filter((l) => shownAmount(l) >= min && shownAmount(l) <= max))[0];
        if (offerTotal(shown) == null) {
          found = { key, min, max };
          break;
        }
      }
      expect(found, 'a GPU model whose cheapest offer has no known shipping').not.toBeNull();
      await page.goto(`/gpu?seg=all&min=${found!.min}&max=${found!.max}&per=100`);
      const row = page.locator(`[data-product-key="${found!.key}"]`);
      await expect(row).toBeVisible({ timeout: 20_000 });
      await expect(row).toContainText(/\+ (μεταφορικά|shipping)/);
    });

    test('(b) the "N of M" counter changes when a filter is ticked', async ({ page }) => {
      await page.goto('/gpu');
      await expect(page.locator(products).first()).toBeVisible({ timeout: 20_000 });
      const [shown, total] = (await counter(page))!;
      // M = all the category's models, the number under the title; the default view (e.g. Gaming GPUs) may show fewer.
      expect(shown).toBeGreaterThan(0);
      expect(shown).toBeLessThanOrEqual(total);
      await expect(page.locator('main h1 + p')).toContainText(String(total));
      if (width < 1024) {
        await page.locator('.catalogue-filter-button').click();
        const dialog = page.getByRole('dialog');
        await dialog.locator('input[type=checkbox]').first().check();
        await dialog.getByRole('button', { name: /^(Δείξε|Show) \d+ / }).click();
        await expect(page.locator('.catalogue-filter-button')).toHaveText(/\(1\)/);
      } else await page.locator('aside input[type=checkbox]').first().check();
      await expect.poll(async () => (await counter(page))![0]).toBeLessThan(shown);
      expect((await counter(page))![1]).toBe(total);
    });

    test('(c) the sort keeps "Recommended" and offers nothing "popular"', async ({ page }) => {
      await page.goto('/gpu');
      await expect(page.locator(products).first()).toBeVisible({ timeout: 20_000 });
      // V4: sort chips on a desktop and a sort sheet everywhere (MobList board), no select.
      await page.getByRole('button', { name: /^(Ταξινόμηση|Sort): / }).click();
      await expect(page.getByRole('dialog').getByRole('radio').first()).toBeVisible(); // the sheet is its own chunk
      const options = await page.getByRole('dialog').getByRole('radio').allInnerTexts();
      expect(options[0]).toMatch(/^(Προτεινόμενα|Recommended)\n/);
      expect(options.join('|')).not.toMatch(/δημοφιλ|popular/i);
    });

    test('(d) no horizontal overflow', async ({ page }) => {
      await page.goto('/gpu');
      await expect(page.locator(products).first()).toBeVisible({ timeout: 20_000 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    });

    test('(e) a filter that keeps only a dearer offer of a model shows that offer\'s price', async ({ page }) => {
      const models = await gpuModels(page);
      let found: { key: string; min: number; max: number; price: number; cheapest: number } | null = null;
      for (const [key, ls] of models) {
        const [cheap, ...rest] = sortOffers(ls);
        const dearer = rest.find((l) => Math.floor(shownAmount(l)) > shownAmount(cheap) + 1);
        if (!dearer) continue;
        const min = Math.floor(shownAmount(dearer));
        const max = Math.ceil(shownAmount(dearer));
        const shown = sortOffers(ls.filter((l) => shownAmount(l) >= min && shownAmount(l) <= max))[0];
        found = { key, min, max, price: shown.price, cheapest: cheap.price };
        break;
      }
      expect(found, 'a GPU model with two offers far enough apart').not.toBeNull();
      await page.addInitScript(() => localStorage.setItem('lang', 'en'));
      await page.goto(`/gpu?seg=all&min=${found!.min}&max=${found!.max}&per=100`);
      const row = page.locator(`[data-product-key="${found!.key}"]`);
      await expect(row).toBeVisible({ timeout: 20_000 });
      await expect(row).toContainText(formatPrice(found!.price, 'en'));
      await expect(row).not.toContainText(formatPrice(found!.cheapest, 'en'));
    });
  });
}
test('model links open the model page; refresh and Back retain query/page/scroll', async ({ page }) => {
  await page.goto('/gpu?sort=price-asc&page=2&per=20&max=1200');
  const names = page.locator(`${products} a[data-product-link]`);
  await expect(names.first()).toBeVisible({ timeout: 20_000 });
  const href = await names.nth(8).getAttribute('href');
  // One row per model (V3): the link opens the model page with all its prices, not one offer.
  expect(href).toMatch(/^\/gpu\/[^?]+$/);
  const listing = await names.nth(8).innerText();
  await page.reload();
  await expect(page.locator(`${products} a[data-product-link]`).nth(8)).toHaveAttribute('href', href!);
  await names.nth(8).scrollIntoViewIfNeeded();
  const before = await page.evaluate(() => scrollY);
  await names.nth(8).click();
  await expect(page).toHaveURL(new RegExp(`${href!.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`));
  await expect(page.locator('main h1:visible').first()).toHaveText(listing);
  await page.goBack();
  await expect(page).toHaveURL(/\/gpu\?sort=price-asc&page=2&per=20&max=1200/);
  await expect(names.first()).toBeVisible();
  await expect.poll(() => page.evaluate((saved) => Math.abs(scrollY - saved), before)).toBeLessThan(60);
});

test('mobile filters isolate drafts, trap focus, cancel on Escape, and apply one URL write', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto('/gpu');
  await expect(page.locator(products).first()).toBeVisible({ timeout: 20_000 });
  const opener = page.locator('.catalogue-filter-button');
  const original = page.url();
  await opener.click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('spinbutton', { name: /Μέγιστη τιμή|Maximum price/ }).fill('300');
  expect(page.url()).toBe(original);
  await page.keyboard.press('Shift+Tab');
  expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(opener).toBeFocused();
  expect(page.url()).toBe(original);
  await opener.click();
  await expect(dialog.getByRole('spinbutton', { name: /Μέγιστη τιμή|Maximum price/ })).toHaveValue('');
  await page.evaluate(() => {
    const original = history.replaceState.bind(history);
    (window as unknown as { writes: number }).writes = 0;
    history.replaceState = (...args) => {
      (window as unknown as { writes: number }).writes++;
      original(...args);
    };
  });
  await dialog.getByRole('spinbutton', { name: /Μέγιστη τιμή|Maximum price/ }).fill('300');
  await dialog.getByRole('button', { name: /^(Δείξε|Show) \d+ / }).click();
  await expect(page).toHaveURL(/max=300/);
  expect(await page.evaluate(() => (window as unknown as { writes: number }).writes)).toBe(1);
  await expect(dialog).toHaveCount(0);
  await page.reload();
  await expect(page.locator(products).first()).toBeVisible();
  await opener.click();
  await expect(dialog.getByRole('spinbutton', { name: /Μέγιστη τιμή|Maximum price/ })).toHaveValue('300');
  const reset = dialog.getByRole('button', { name: /^(Καθαρισμός όλων|Clear all)$/ }); // V4 sheet header (MobList board)
  await reset.click();
  await expect(dialog.getByRole('spinbutton', { name: /Μέγιστη τιμή|Maximum price/ })).toHaveValue('');
  await expect(page).toHaveURL(/max=300/);
  await page.keyboard.press('Escape'); // V4: the sheet has no Cancel button (MobList board); closing drops the draft
  await expect(page).toHaveURL(/max=300/);
  await opener.click();
  await expect(dialog.getByRole('spinbutton', { name: /Μέγιστη τιμή|Maximum price/ })).toHaveValue('300');
  await reset.click();
  await expect(dialog.getByRole('spinbutton', { name: /Μέγιστη τιμή|Maximum price/ })).toHaveValue('');
  await dialog.getByRole('button', { name: /^(Δείξε|Show) \d+ / }).click();
  await expect(page).not.toHaveURL(/max=300/);
});

test('no-build pick mode adds the exact individual product with a qualified pin', { tag: '@desktop' }, async ({ page }) => {
  await page.goto('/about');
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('lang', 'en');
  });
  await page.goto('/gpu?pick=1');
  const product = page
    .locator(products)
    .filter({ has: page.getByRole('button', { name: /^Add/ }) })
    .first();
  await expect(product).toBeVisible({ timeout: 20_000 });
  await expect(product.getByRole('button', { name: /^Add/ })).toBeEnabled({ timeout: 20_000 });
  const key = await product.getAttribute('data-product-key');
  await product.getByRole('button', { name: /^Add/ }).click();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('pcBuild') ?? '{}').offers?.gpu)).toBe(key);
  await page.goto('/case?pick=1');
  await expect(page.locator('[data-pick="bar"] [role="status"]')).toContainText('Checked against your build', { timeout: 20_000 });
  await expect(page.locator(products).first()).toBeVisible();
  await expect(page.getByRole('switch', { name: /^Only compatible/ })).toBeChecked();
});

test('honest empty results and a failed data request can be retried', async ({ page }) => {
  await page.goto('/gpu?q=zzqqxx-no-such-product');
  await expect(page.locator('.catalogue-empty')).toBeVisible({
    timeout: 20_000,
  });
  await page.locator('.catalogue-empty button').click();
  await expect(page.locator(products).first()).toBeVisible();
  await page.route('**/data/cpu/list.v2.json*', (route) => route.fulfill({ status: 503, body: 'Unavailable' }));
  await page.goto('/cpu');
  const retry = page.getByRole('button', { name: /Δοκίμασε ξανά|Try again/ });
  await expect(retry).toBeVisible();
  await page.unroute('**/data/cpu/list.v2.json*');
  await retry.click();
  await expect(page.locator(products).first()).toBeVisible({ timeout: 20_000 });
});

for (const width of [360, 390, 820, 951, 1023, 1024, 1440, 1920]) {
  test(`catalogue fits ${width}px: rows below 1024px, cards or rows above`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto('/gpu?per=20');
    await expect(page.locator(products).first()).toBeVisible({
      timeout: 20_000,
    });
    if (width === 390 || width === 1440)
      await page.screenshot({
        path: testInfo.outputPath(`catalogue-${width}-en.png`),
        fullPage: false,
      });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    if (width < 1024) {
      await expect(page.locator('.catalogue-rows')).toBeVisible();
      await expect(page.locator('.catalogue-cards')).toHaveCount(0);
    } else {
      await expect(page.locator('.catalogue-cards')).toBeVisible();
      const columns = await page.locator('.catalogue-cards').evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length);
      expect(columns).toBeGreaterThanOrEqual(2);
      await page.getByRole('radio', { name: /^(Πίνακας|Table)$/ }).click(); // V4: Κάρτες / Πίνακας radios
      await expect(page.locator('.catalogue-rows')).toBeVisible();
      await page.getByRole('radio', { name: /^(Κάρτες|Cards)$/ }).click();
      await expect(page.locator('.catalogue-cards')).toBeVisible();
    }
  });
}

for (const lang of ['el', 'en']) {
  test(`every published category exposes listing specifications in ${lang}`, async ({ page }, testInfo) => {
    await page.addInitScript((lang) => localStorage.setItem('lang', lang), lang);
    await page.setViewportSize({ width: 1440, height: 1100 });
    for (const cat of PUBLISHED) {
      await page.goto(`/${cat}?per=20`);
      await expect(page.locator(products).first()).toBeVisible({ timeout: 20_000 });
      await expect(page.locator(`${products} .catalogue-specs`).first()).not.toBeEmpty();
      expect(await page.locator(`${products} a[data-product-link]`).first().getAttribute('href')).toMatch(new RegExp(`^/${cat}/[^?]+$`));
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await page.screenshot({ path: testInfo.outputPath(`${cat}-1440-${lang}.png`), fullPage: false, animations: 'disabled' });
    }
    await page.setViewportSize({ width: 390, height: 900 });
    await page.goto('/gpu?per=20');
    await expect(page.locator(products).first()).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath(`gpu-390-${lang}.png`), animations: 'disabled' });
    await page.locator('.catalogue-filter-button').click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath(`filters-390-${lang}.png`), animations: 'disabled' });
  });
}

// V4 R2: numbered pages instead of «see more»: ?page=N, Back/Forward, filters and sort kept, a filter change starts at page 1,
// a page past the end shows the last one, and the page never renders more than one page of products.
test('numbered pages: page 2 in the address, Back returns to page 1, a filter resets the page, a page past the end clamps', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('lang', 'en'));
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/gpu?sort=price-asc');
  const nav = page.getByRole('navigation', { name: 'Result pages' });
  await expect(nav).toBeVisible({ timeout: 20_000 });
  await expect(page.locator(products)).toHaveCount(24); // cards: 24 a page
  await expect(nav.getByRole('button', { name: 'Page 1' })).toHaveAttribute('aria-current', 'page');
  const firstOnPage1 = await page.locator(`${products} a[data-product-link]`).first().getAttribute('href');
  await nav.getByRole('button', { name: 'Page 2' }).click();
  await expect(page).toHaveURL(/\/gpu\?sort=price-asc&page=2$/);
  await expect(nav.getByRole('button', { name: 'Page 2' })).toHaveAttribute('aria-current', 'page');
  await expect(page.locator(`${products} a[data-product-link]`).first()).not.toHaveAttribute('href', firstOnPage1!);
  // The list's top is in view after the change.
  await expect.poll(() => page.locator('[id^="results-"]').evaluate((el) => Math.abs(el.getBoundingClientRect().top) < 400)).toBe(true);
  await page.goBack();
  await expect(page).toHaveURL(/\/gpu\?sort=price-asc$/);
  await expect(page.locator(`${products} a[data-product-link]`).first()).toHaveAttribute('href', firstOnPage1!);
  await page.goForward();
  await expect(page).toHaveURL(/page=2/);
  await expect(nav.getByRole('button', { name: 'Page 2' })).toHaveAttribute('aria-current', 'page');
  // A filter change starts again at page 1 (and keeps the sort).
  await page.locator('aside').getByRole('checkbox').first().check();
  await expect(page).not.toHaveURL(/page=/);
  await expect(page).toHaveURL(/sort=price-asc/);
  // Back to a plain address at page 2: Back goes to the plain address's page 1.
  await page.goto('/gpu');
  await expect(nav).toBeVisible({ timeout: 20_000 });
  await nav.getByRole('button', { name: 'Next' }).click();
  await expect(page).toHaveURL(/\/gpu\?page=2$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/gpu$/);
  await expect(nav.getByRole('button', { name: 'Page 1' })).toHaveAttribute('aria-current', 'page');
  // A page past the end shows the last one and the address follows.
  await page.goto('/gpu?page=9999');
  await expect(nav).toBeVisible({ timeout: 20_000 });
  await expect(page).not.toHaveURL(/page=9999/);
  const last = await nav.locator('[aria-current=page]').innerText();
  expect(Number(last.replace(/\D/g, ''))).toBeGreaterThan(1);
  await expect(nav.getByRole('button', { name: 'Next' })).toBeDisabled();
});

test('numbered pages on a phone: «Page x of N» between the arrows, 30 rows a page, no overflow', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('lang', 'en'));
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto('/ram');
  const nav = page.getByRole('navigation', { name: 'Result pages' });
  await expect(nav).toBeVisible({ timeout: 20_000 });
  await expect(page.locator(products)).toHaveCount(30);
  await expect(nav.getByText(/^Page 1 of \d+$/)).toBeVisible();
  await nav.getByRole('button', { name: 'Next' }).click();
  await expect(page).toHaveURL(/\/ram\?page=2$/);
  await expect(nav.getByText(/^Page 2 of \d+$/)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

// A native <details> for the card-model tree did not open on iPhone Safari: its maker heads are buttons now.
test('phone: the card-model maker heads open and close, and a chip can be ticked inside', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('lang', 'en'));
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto('/gpu?per=20');
  await expect(page.locator(products).first()).toBeVisible({ timeout: 20_000 });
  await page.locator('.catalogue-filter-button').click();
  const sheet = page.getByRole('dialog');
  const head = sheet.locator('.cv-tree__head').first();
  await head.scrollIntoViewIfNeeded();
  await expect(head).toHaveAttribute('aria-expanded', 'false');
  const box = head.locator('xpath=following-sibling::div[1]');
  await expect(box).toBeHidden();
  await head.click();
  await expect(head).toHaveAttribute('aria-expanded', 'true');
  await expect(box).toBeVisible();
  const option = box.locator('input[type=checkbox]:not([disabled])').first();
  await option.check();
  await expect(head.locator('.cv-sec__n')).toHaveText('1');
  await head.click();
  await expect(box).toBeHidden();
  await expect(head.locator('.cv-sec__n')).toHaveText('1'); // a ticked value keeps its count when folded
});
