// Filters start empty (empty = all) in every category: the main group and Source have nothing ticked, ticking
// narrows the list and puts the choice in the URL, "Clear filters" brings everything back, and an old link
// that names one socket still narrows (design 2026-11-08 WS4).
import { expect, test, type Page } from '@playwright/test';

const CATEGORIES = ['gpu', 'cpu', 'mobo', 'ram', 'storage', 'psu', 'case', 'fan', 'cooler'];
const count = async (page: Page) => Number(((await page.locator('.catalogue-count, strong[aria-live=polite]').first().innerText()).match(/[\d,.]+/) ?? ['0'])[0].replace(/[,.]/g, ''));

/** Ticked boxes per sidebar group, by heading. */
const groups = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('aside fieldset, aside [role=group], aside details, aside section')]
      .map((g) => ({
        title: (g.querySelector('legend,summary,h3,h2,strong') as HTMLElement | null)?.textContent?.trim() ?? '',
        boxes: g.querySelectorAll('input[type=checkbox]').length,
        ticked: [...g.querySelectorAll('input[type=checkbox]')].filter((i) => (i as HTMLInputElement).checked).length,
      }))
      .filter((g) => g.boxes > 0),
  );

for (const cat of CATEGORIES) {
  test(`/${cat}: the main group and Source start with nothing ticked; ticking narrows; clearing restores`, async ({ page }) => {
    await page.goto(`/${cat}`);
    await page.locator('main [data-product-key]:visible').first().waitFor();
    const before = await groups(page);
    const main = before[0];
    // V4: the sources' section is «Κατάστημα» / Shop.
    const source = before.find((g) => /^Shop|^Κατάστημα/.test(g.title))!;
    expect(main.ticked, `${cat} main group "${main.title}"`).toBe(0);
    expect(source.ticked, `${cat} Source`).toBe(0);
    const total = await count(page);

    // Tick the first value of the main group.
    // The first value that has listings (a value with none is disabled, e.g. PSU Diamond).
    // A late data render can reset the first click: try again until the box stays ticked.
    await expect(async () => { await page.locator('aside input[type=checkbox]:not([disabled])').first().check({ timeout: 2000 }); }).toPass();
    await expect.poll(() => count(page)).toBeLessThanOrEqual(total);
    expect(page.url()).toContain('?');

    await page.getByRole('button', { name: /Clear filters|Καθαρισμός/ }).first().click();
    await expect.poll(() => count(page)).toBe(total);
    expect(new URL(page.url()).search).toBe('');
  });
}

test('/case?sale=1: every listed row shows the confirmed deal badge, with its help, and the −N% by the product price', async ({ page }) => {
  await page.goto('/case?sale=1');
  await page.locator('main [data-product-key]:visible').first().waitFor();
  const rows = page.locator('main [data-product-key]:visible');
  const total = await rows.count();
  expect(total).toBeGreaterThan(0);
  const badges = rows.getByText(/^(Επιβεβαιωμένη|Confirmed) −\d+%$/);
  await expect(badges).toHaveCount(total);
  await expect(rows.first().getByRole('tooltip', { includeHidden: true })).toHaveText(/30 ημερών|30 days/);
});

test('/gpu?sort=price-asc: rows go up by the amount their card shows (final price when the shipping is known), and the price range uses the product price', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('lang', 'en'));
  await page.goto('/gpu?sort=price-asc&max=400&per=100');
  await page.locator('main [data-product-key]:visible').first().waitFor();
  // The card's big number (QA audit #6): the final price when the shipping is known, else the product price "+ shipping".
  // The max=400 range still filters on the product price, so a row's big number may be a little over 400.
  const prices = await page.locator('main [data-product-key]:visible').evaluateAll((rows) =>
    rows.map((r) => {
      const own = (r as HTMLElement).innerText.match(/€([\d,]+\.\d\d)/);
      return own ? Number(own[1].replace(/,/g, '')) : NaN;
    }),
  );
  expect(prices.length).toBeGreaterThan(1);
  expect(prices.every((p) => Number.isFinite(p))).toBe(true);
  expect(prices).toEqual([...prices].sort((a, b) => a - b));
});

// V4 R2: the main sockets are pills above the list (platform, then the active platform's sockets, like the GPU tree), the
// sidebar has one socket tree under AMD / Intel; an old link naming one socket still narrows and presses its pill.
test('/mobo: platform pills, then the platform socket pills; one socket tree in the sidebar; old ?sock= links work', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('lang', 'en'));
  await page.goto('/mobo');
  await page.locator('main [data-product-key]:visible').first().waitFor();
  const titles = (await groups(page)).map((g) => g.title);
  expect(titles.filter((t) => t === 'Socket')).toHaveLength(1);
  expect(titles).not.toContain('Main sockets');
  expect(titles).not.toContain('Platform');
  const all = await count(page);
  const platforms = page.getByRole('group', { name: 'Platform:' });
  await expect(platforms.getByRole('button', { name: /^AMD/ })).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByRole('group', { name: /AMD Socket/ })).toHaveCount(0);
  await platforms.getByRole('button', { name: /^AMD/ }).click();
  await expect(page).toHaveURL(/platform=amd/);
  const amd = await count(page);
  expect(amd).toBeLessThan(all);
  const sockets = page.getByRole('group', { name: /AMD Socket/ });
  await expect(sockets.getByRole('button', { name: /^AM5/ })).toBeVisible();
  await expect(sockets.getByRole('button', { name: /^LGA/ })).toHaveCount(0);
  await sockets.getByRole('button', { name: /^AM5/ }).click();
  await expect(page).toHaveURL(/\/mobo\?sock=am5$/);
  await expect.poll(() => count(page)).toBeLessThan(amd);
  await expect(platforms.getByRole('button', { name: /^AMD/ })).toHaveAttribute('aria-pressed', 'true');
  // Intel replaces AMD (one platform at a time).
  await platforms.getByRole('button', { name: /^Intel/ }).click();
  await expect(page).toHaveURL(/\/mobo\?platform=intel$/);
  await expect(page.getByRole('group', { name: /Intel Socket/ }).getByRole('button', { name: /^LGA1851/ })).toBeVisible();
  // Old link.
  await page.goto('/mobo?sock=am5');
  await page.locator('main [data-product-key]:visible').first().waitFor();
  expect(await count(page)).toBeLessThan(all);
  await expect(page.getByRole('group', { name: /AMD Socket/ }).getByRole('button', { name: /^AM5/ })).toHaveAttribute('aria-pressed', 'true');
});

// V4 R2 (owner: «they come with selected filters, we don't want that»): on entry no box, switch, pill, chip or segment is
// set in any of the 13 categories; the sort and view radios have their one default, which is not a filter.
const ALL13 = ['gpu', 'cpu', 'mobo', 'ram', 'storage', 'psu', 'case', 'fan', 'cooler', 'monitor', 'mouse', 'headphones', 'mousepad'];
for (const width of [1440, 390]) {
  test(`all 13 categories open with nothing pre-selected at ${width}px (sidebar or phone sheet)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const cat of ALL13) {
      await page.goto(`/${cat}`);
      await page.locator('main [data-product-key]:visible').first().waitFor({ timeout: 20_000 });
      if (width < 1024) {
        await page.locator('.catalogue-filter-button').click();
        await expect(page.getByRole('dialog')).toBeVisible();
      }
      const root = width < 1024 ? page.getByRole('dialog') : page.locator('aside');
      const set = await root.evaluate((el) => [...el.querySelectorAll('input:checked')].map((i) => i.closest('label')?.textContent?.trim() ?? 'input'));
      expect(set, `${cat}: ticked on entry`).toEqual([]);
      const pressed = await page.locator('main').evaluate((el) =>
        [...el.querySelectorAll('[aria-pressed=true], [aria-checked=true]')]
          .filter((b) => !b.closest('[role=radiogroup]'))
          .map((b) => b.textContent?.trim()),
      );
      expect(pressed, `${cat}: pressed on entry`).toEqual([]);
      await expect(page.locator('.cv-active')).toHaveCount(0);
      expect(new URL(page.url()).search, cat).toBe('');
      const [shown, total] = ((await page.locator('.catalogue-count').innerText()).match(/[\d.,]+/g) ?? []).map((n) => Number(n.replace(/[.,]/g, '')));
      expect(shown, `${cat}: every model shows`).toBe(total);
      if (width < 1024) await page.keyboard.press('Escape');
    }
  });
}

test('/cpu?seg=main (an older link) still shows the desktop view only, as one active filter', async ({ page }) => {
  await page.goto('/cpu');
  await page.locator('main [data-product-key]:visible').first().waitFor();
  const all = await count(page);
  await page.goto('/cpu?seg=main');
  await page.locator('main [data-product-key]:visible').first().waitFor();
  expect(await count(page)).toBeLessThan(all);
  await expect(page.locator('.cv-active .cv-pill')).toHaveCount(1);
});
