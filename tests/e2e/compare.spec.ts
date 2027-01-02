import { expect, test, type Locator, type Page } from '@playwright/test';

const rows = '[data-product-key]';
const tray = '[data-compare-tray]';
const add = (page: Page, n: number) => page.locator(`${rows} [data-compare-ref]`).nth(n).click();
const stored = (page: Page) => page.evaluate(() => localStorage.getItem('pfCompare:v1'));

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('lang', 'en'));
});

test('add from the list, the tray counts, /compare shows a table, reload keeps it, remove empties it', async ({ page }) => {
  await page.goto('/gpu');
  await expect(page.locator(rows).first()).toBeVisible({ timeout: 20_000 });
  await add(page, 0);
  await add(page, 1);
  await expect(page.locator(tray)).toContainText('(2)');
  await page.locator('[data-compare-open]').click();
  await expect(page).toHaveURL(/\/compare$/);
  await expect(page.locator('[data-compare-table] thead th')).toHaveCount(3, { timeout: 20_000 });
  await expect(page.locator('[data-compare-row="price:price"]')).toBeVisible();
  await expect(page.locator(tray)).toHaveCount(0); // the page itself is the tray here
  await page.reload();
  await expect(page.locator('[data-compare-table] thead th')).toHaveCount(3, { timeout: 20_000 });
  await page.getByRole('button', { name: 'Remove' }).first().click();
  await page.getByRole('button', { name: 'Remove' }).first().click();
  await expect(page.getByText('Nothing to compare yet')).toBeVisible();
  expect(JSON.parse((await stored(page))!).groups).toEqual({});
});

test('a fifth product is refused with a message, nothing is dropped', async ({ page }) => {
  await page.goto('/gpu');
  await expect(page.locator(rows).first()).toBeVisible({ timeout: 20_000 });
  for (let i = 0; i < 5; i++) await add(page, i);
  await expect(page.getByText('You can compare up to 4 products. Remove one to add another.')).toBeVisible();
  expect(JSON.parse((await stored(page))!).groups.gpu).toHaveLength(4);
});

test('the fifth-product message is the Greek one in Greek', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('lang', 'el'));
  await page.goto('/gpu');
  await expect(page.locator(rows).first()).toBeVisible({ timeout: 20_000 });
  for (let i = 0; i < 5; i++) await add(page, i);
  await expect(page.getByText('Συγκρίνεις έως 4 προϊόντα. Βγάλε ένα για να προσθέσεις άλλο.')).toBeVisible();
});

// @desktop below: on a phone the tray waits for a second product (CompareTray), and these add only one.
test('the model page has a Compare button that adds the family', { tag: '@desktop' }, async ({ page }) => {
  await page.goto('/gpu');
  const href = await page.locator(`${rows} a[data-product-link]`).first().getAttribute('href');
  await page.goto(href!);
  const button = page.locator('[data-product-header] [data-compare-ref]');
  await button.click();
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator(tray)).toContainText('(1)');
});

test('a share link shows its group and never overwrites the saved one', async ({ page }) => {
  await page.goto('/gpu');
  await expect(page.locator(rows).first()).toBeVisible({ timeout: 20_000 });
  await add(page, 0);
  await add(page, 1);
  const before = await stored(page);
  const refs = await page.locator(`${rows} [data-compare-ref]`).evaluateAll((els) => els.slice(2, 4).map((e) => e.getAttribute('data-compare-ref')));
  await page.goto(`/compare?v=1&cat=gpu&items=${encodeURIComponent(refs.join(','))}`);
  await expect(page.locator('[data-compare-table] thead th')).toHaveCount(3, { timeout: 20_000 });
  await expect(page.getByText('Shared comparison')).toBeVisible();
  expect(await stored(page)).toBe(before);
  await page.goto('/compare?v=1&cat=gpu&items=nonsense');
  await expect(page.getByText('not valid')).toBeVisible();
});

test('the tray is not shown in the PC builder', { tag: '@desktop' }, async ({ page }) => {
  await page.goto('/gpu');
  await expect(page.locator(rows).first()).toBeVisible({ timeout: 20_000 });
  await add(page, 0);
  await expect(page.locator(tray)).toBeVisible();
  await page.goto('/builder');
  await expect(page.locator(tray)).toHaveCount(0);
});

test('phone: /compare scrolls sideways inside the table, first column sticky, page does not scroll', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/gpu');
  await expect(page.locator(rows).first()).toBeVisible({ timeout: 20_000 });
  for (let i = 0; i < 4; i++) await add(page, i);
  await page.locator('[data-compare-open]').click();
  await expect(page.locator('[data-compare-table] thead th')).toHaveCount(5, { timeout: 20_000 });
  const box = page.locator('[data-compare-scroll]');
  expect(await box.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= 360)).toBe(true);
  expect(await page.locator('[data-compare-table] thead th').first().evaluate((el) => getComputedStyle(el).position)).toBe('sticky');
  await box.evaluate((el) => (el.scrollLeft = 200));
  const x = (n: number) => page.locator('[data-compare-table] thead th').nth(n).evaluate((el) => el.getBoundingClientRect().left);
  expect(Math.abs((await x(0)) - (await box.evaluate((el) => el.getBoundingClientRect().left)))).toBeLessThan(2); // stays in view
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= 360)).toBe(true);
});

test('phone: two products fit side by side', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/gpu');
  await expect(page.locator(rows).first()).toBeVisible({ timeout: 20_000 });
  for (let i = 0; i < 3; i++) await add(page, i);
  await page.locator('[data-compare-open]').click();
  const heads = page.locator('[data-compare-table] thead th');
  await expect(heads).toHaveCount(4, { timeout: 20_000 });
  const right = (l: Locator) => l.evaluate((el) => el.getBoundingClientRect().right);
  expect(await right(heads.nth(2))).toBeLessThanOrEqual((await right(page.locator('[data-compare-scroll]'))) + 1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= 320)).toBe(true);
});

test('no word for "best" on the compare page, in either language', async ({ page }) => {
  for (const [lang, word] of [['el', /καλύτερ/i], ['en', /\bbest\b/i]] as const) {
    await page.addInitScript((l) => localStorage.setItem('lang', l), lang);
    await page.goto('/gpu');
    await expect(page.locator(rows).first()).toBeVisible({ timeout: 20_000 });
    await page.evaluate(() => localStorage.removeItem('pfCompare:v1'));
    await page.reload();
    await expect(page.locator(rows).first()).toBeVisible({ timeout: 20_000 });
    await add(page, 0);
    await add(page, 1);
    await page.locator('[data-compare-open]').click();
    await expect(page.locator('[data-compare-row="price:price"]')).toBeVisible({ timeout: 20_000 });
    expect(await page.locator('body').innerText()).not.toMatch(word);
    const badge = page.locator('[data-compare-row="price:price"] [data-lowest-badge]'); // absent on a tie or when the two numbers are not the same kind
    if (await badge.count()) expect(await badge.innerText()).toBe(lang === 'el' ? 'Χαμηλότερη τιμή' : 'Lowest price');
  }
});

test('"Only differences" hides the rows that are the same for every product; "Highlight differences" fades them', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('lang', 'el'));
  // RAM kits share rows (type, form factor); the GPU table's curated rows often differ in every row.
  await page.goto('/ram');
  await expect(page.locator(rows).first()).toBeVisible({ timeout: 20_000 });
  await add(page, 0);
  await add(page, 1);
  await page.locator('[data-compare-open]').click();
  await expect(page.locator('[data-compare-table] thead th')).toHaveCount(3, { timeout: 20_000 });
  const same = page.locator('[data-compare-row][data-status="same"]');
  const differs = page.locator('[data-compare-row][data-status="differs"]');
  await expect(differs.first()).toBeVisible();
  const before = await same.count();
  expect(before).toBeGreaterThan(0);
  // Board (Compare.dc.html): «Τόνισε τις διαφορές» is on by default and fades equal rows; «Μόνο διαφορές» hides them.
  const fade = page.getByRole('switch', { name: 'Τόνισε τις διαφορές' });
  await expect(fade).toHaveAttribute('aria-checked', 'true');
  const opacity = () => page.locator('[data-compare-row]').evaluateAll((els) => els.map((el) => `${el.getAttribute('data-status')}:${getComputedStyle(el).opacity}`));
  for (const o of await opacity()) expect(o.startsWith('same:') ? o === 'same:0.55' : o.endsWith(':1')).toBe(true);
  await fade.click();
  await expect(fade).toHaveAttribute('aria-checked', 'false');
  for (const o of await opacity()) expect(o.endsWith(':1')).toBe(true);
  const toggle = page.getByRole('switch', { name: 'Μόνο διαφορές' });
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-checked', 'true');
  await expect(same).toHaveCount(0);
  expect(await differs.count()).toBeGreaterThan(0);
  await toggle.click();
  await expect(same).toHaveCount(before);
});

test('the lowest-price badge sits beside the smallest shown price, and the page shows tier rows for cards', async ({ page }) => {
  await page.goto('/gpu');
  await expect(page.locator(rows).first()).toBeVisible({ timeout: 20_000 });
  await add(page, 0);
  await add(page, 1);
  await page.locator('[data-compare-open]').click();
  await expect(page.locator('[data-compare-table] thead th')).toHaveCount(3, { timeout: 20_000 });
  // The badge sits beside the smallest number shown (it is absent on a tie or when the numbers are not the same kind).
  const cells = await page.locator('[data-compare-row="price:price"] td').evaluateAll((tds) =>
    tds.map((td) => ({ badge: !!td.querySelector('[data-lowest-badge]'), amount: parseFloat((td.querySelector('[aria-hidden="true"]')?.textContent ?? '').replace(/[^\d.]/g, '')) })),
  );
  expect(cells).toHaveLength(2);
  const marked = cells.filter((c) => c.badge);
  expect(marked.length).toBeLessThanOrEqual(1);
  for (const m of marked) expect(cells.every((c) => c === m || m.amount < c.amount)).toBe(true);
  await expect(page.locator('[data-compare-row^="tier:"]')).toHaveCount(3);
});

test('works with blocked storage (this tab only)', { tag: '@desktop' }, async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = function (k: string, v: string) {
      if (k === 'pfCompare:v1') throw new Error('blocked');
      return Object.getPrototypeOf(this).setItem?.call(this, k, v);
    };
  });
  await page.goto('/gpu');
  await expect(page.locator(rows).first()).toBeVisible({ timeout: 20_000 });
  await add(page, 0);
  await expect(page.locator(tray)).toContainText('(1)');
});

test('another tab sees the change at once (storage event)', { tag: '@desktop' }, async ({ page, context }) => {
  await page.goto('/gpu');
  await expect(page.locator(rows).first()).toBeVisible({ timeout: 20_000 });
  const other = await context.newPage();
  await other.goto('/cpu');
  await expect(other.locator(rows).first()).toBeVisible({ timeout: 20_000 });
  await expect(other.locator(tray)).toHaveCount(0);
  await add(page, 0);
  await expect(other.locator(tray)).toContainText('Graphics cards', { timeout: 5_000 });
  await page.locator(tray).getByRole('button', { name: 'Clear', exact: true }).click();
  await expect(other.locator(tray)).toHaveCount(0, { timeout: 5_000 });
});

test('keyboard: Enter on a Compare button toggles it; the table is reachable by Tab', async ({ page }) => {
  await page.goto('/gpu');
  await expect(page.locator(rows).first()).toBeVisible({ timeout: 20_000 });
  const button = page.locator(`${rows} [data-compare-ref]`).first();
  await button.focus();
  await page.keyboard.press('Enter');
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Enter');
  await expect(button).toHaveAttribute('aria-pressed', 'false');
  await page.keyboard.press('Space');
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  await add(page, 1); // one product opens the "add a second one" view; the switches come with two
  await page.locator('[data-compare-open]').focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/compare$/);
  const hide = page.getByRole('switch', { name: 'Only differences' });
  await hide.focus();
  await page.keyboard.press('Enter');
  await expect(hide).toHaveAttribute('aria-checked', 'true');
});

test('saving a shared comparison puts it in the saved group', async ({ page }) => {
  await page.goto('/gpu');
  await expect(page.locator(rows).first()).toBeVisible({ timeout: 20_000 });
  const refs = await page.locator(`${rows} [data-compare-ref]`).evaluateAll((els) => els.slice(0, 2).map((e) => e.getAttribute('data-compare-ref')));
  await page.goto(`/compare?v=1&cat=gpu&items=${encodeURIComponent(refs.join(','))}`);
  await page.locator('[data-compare-save]').click();
  await expect(page).toHaveURL(/\/compare$/);
  await expect(page.getByText('Shared comparison')).toHaveCount(0);
  expect(JSON.parse((await stored(page))!).groups.gpu).toHaveLength(2);
});

for (const cat of ['gpu', 'cpu', 'mobo', 'ram', 'storage', 'psu', 'case', 'fan', 'cooler']) {
  for (const lang of ['el', 'en']) {
    // @desktop: it sets its own widths (1440 and 360); under WebKit on Windows the page dies on these reloads, on the live site too.
    test(`${cat} (${lang}): two products compare, no sideways scroll at 1440 and 360`, { tag: '@desktop' }, async ({ page }) => {
      await page.addInitScript((l) => localStorage.setItem('lang', l), lang);
      for (const width of [1440, 360]) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto(`/${cat}`);
        await expect(page.locator(rows).first()).toBeVisible({ timeout: 20_000 });
        await page.evaluate(() => localStorage.removeItem('pfCompare:v1'));
        await page.reload();
        await expect(page.locator(rows).first()).toBeVisible({ timeout: 20_000 });
        await add(page, 0);
        await add(page, 1);
        await page.locator('[data-compare-open]').click();
        await expect(page.locator('[data-compare-table] thead th')).toHaveCount(3, { timeout: 20_000 });
        await expect(page.locator('[data-compare-row]').first()).toBeVisible();
        expect(await page.locator('[data-compare-row="price:price"]').count()).toBe(1);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      }
    });
  }
}

test('two categories: «Clear all» empties both, Undo brings both back', async ({ page }) => {
  for (const cat of ['gpu', 'cpu']) {
    await page.goto(`/${cat}`);
    await expect(page.locator(rows).first()).toBeVisible({ timeout: 20_000 });
    await add(page, 0);
    await add(page, 1);
  }
  const before = await stored(page);
  await page.locator(tray).getByRole('button', { name: 'Clear all' }).click();
  await expect(page.locator(tray)).toHaveCount(0);
  expect(JSON.parse((await stored(page))!).groups).toEqual({});
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.locator(tray)).toContainText('(2)');
  expect(JSON.parse((await stored(page))!)).toEqual(JSON.parse(before!));
});
