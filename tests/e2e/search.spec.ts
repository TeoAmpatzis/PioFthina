import { expect, test } from '@playwright/test';
import { PUBLISHED } from './published';

// V4 (Search boards): the query is typed in the header's box (the page has no form of its own); the price filter's Enter
// still moves focus to the heading.
test('keyboard submissions move focus to updated search heading', async ({ page }) => {
  await page.goto('/search?q=rtx');
  const heading = page.locator('main h1');
  const query = page.locator('header input[role=combobox]:visible');
  await query.fill('ryzen');
  await query.press('Enter');
  await expect(heading).toContainText('ryzen');
  await page.locator('input[name=min]').fill('100');
  await page.locator('input[name=min]').press('Enter');
  await expect(page).toHaveURL(/min=100/);
  await expect(heading).toBeFocused();
});

for (const width of [360, 1440]) {
  test(`404 offers working recovery at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/unknown-page');
    await expect(page.locator('main h1')).toBeVisible();
    await expect(page.locator('main nav a')).toHaveCount(PUBLISHED.length);
    await expect(page.locator('main a[href="/builder"]')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: `test-results/task6-fixes/${width}-404.png`, fullPage: true });
    const search = page.locator('main input[role=combobox]');
    await search.fill('rtx');
    await search.press('Enter');
    await expect(page).toHaveURL(/\/search\?q=rtx$/);
    await expect(page.locator('.search-results > li').first()).toBeVisible();
  });
}

test('search is complete, filtered, bookmarkable and restores history', async ({ page }) => {
  await page.goto('/search?q=rtx&cat=gpu&sort=price-asc');
  const results = page.locator('.search-results > li');
  await expect(results.first()).toBeVisible();
  await expect(page.locator('.search-results').first()).toContainText(/\d+\s+(τιμές|τιμή|prices?)\s+(από|from)\s+\d+\s+(πηγές|πηγή|sources?)/);
  await page.locator('.search-toolbar select').selectOption('price-desc');
  await expect(page).toHaveURL(/sort=price-desc/);
  await page.goBack();
  await expect(page.locator('.search-toolbar select')).toHaveValue('price-asc');
  await page.goForward();
  await expect(page.locator('.search-toolbar select')).toHaveValue('price-desc');
  await page.reload();
  await expect(results.first()).toBeVisible();
  await expect(page.locator('.search-scope [aria-pressed=true]')).toContainText(/γραφικών|graphics/i);
  await page.locator('input[name=min]').fill('999999');
  await page.locator('.search-filters button').click();
  await expect(page.locator('main')).toContainText(/Δεν βρήκαμε κάτι για|We didn't find anything for/);
  await expect(page.locator('main')).toContainText(/Δοκίμασε λιγότερες λέξεις ή ένα μοντέλο, π\.χ\. RTX 5060|Try fewer words or a model, e\.g\. RTX 5060/);
});

const COUNT = /^(\d[\d.,\s]*)(?:τιμές|τιμή|prices?)\s+(?:από|from)\s+(\d+)\s+(?:πηγές|πηγή|sources?)\s+(?:για|for)/;
const whole = (s: string) => Number(s.replace(/\D/g, ''));

test('the headline counts prices and sources, and the source filter changes the count', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('lang', 'en')); // \b below does not work next to Greek letters
  await page.goto('/search?q=rtx');
  const status = page.locator('.search-toolbar [role=status]');
  await expect(status).toHaveText(COUNT);
  const all = COUNT.exec((await status.textContent())!)!;
  expect(Number(all[2])).toBeGreaterThan(1);
  expect(Number(all[2])).toBeLessThanOrEqual(7); // seven sources since Plaisio, PowerPC and Kotsovolos
  const skroutz = page.locator('.search-filters fieldset label', { hasText: 'Skroutz' });
  const shown = whole((await skroutz.locator('.ui-num').textContent())!);
  await skroutz.locator('input').check();
  await expect(page).toHaveURL(/[?&]source=skroutz/);
  await expect(status).toContainText(/\b1\s+(πηγή|source)\b/);
  const one = COUNT.exec((await status.textContent())!)!;
  expect(whole(one[1])).toBe(shown);
  expect(whole(one[1])).toBeLessThan(whole(all[1]));
  await page.reload();
  await expect(skroutz.locator('input')).toBeChecked();
  await expect(status).toContainText(/\b1\s+(πηγή|source)\b/);
  await skroutz.locator('input').uncheck();
  await expect(page).not.toHaveURL(/source=/);
  expect(whole(COUNT.exec((await status.textContent())!)![1])).toBe(whole(all[1]));
});

test('results are grouped by category with a price block, and graphics cards show their tier', async ({ page }) => {
  await page.goto('/search?q=rtx&cat=gpu');
  const group = page.locator('.search-group').first();
  await expect(group.locator('h2')).toBeVisible();
  const row = group.locator('.search-results > li').first();
  await expect(row.locator('[role=group]')).toBeVisible();
  // every card the tier table knows shows «tier N» (a family named with its VRAM, e.g. "RTX 5060 Ti 8GB", must too)
  await expect(group.locator('.search-tier', { hasText: /\d/ }).first()).toBeVisible();
  await page.goto('/search?q=rtx+5060+ti&cat=gpu');
  const named =page.locator('.search-results > li', { hasText: /RTX 5060 Ti \d+GB/ }).first();
  await expect(named.locator('.search-tier')).toContainText(/(επίπεδο|tier) \d/);
  await expect(page.locator('.search-results > li a').first()).toHaveAttribute('href', /^\/gpu\/./);
});

test('an empty answer names the query and offers a way out', async ({ page }) => {
  await page.goto('/search?q=zzqxv');
  await expect(page.locator('main')).toContainText(/Δεν βρήκαμε κάτι για «zzqxv»|We didn't find anything for “zzqxv”/);
  await expect(page.locator('main a[href="/parts"]')).toBeVisible();
  await page.goto('/search?q=rtx&source=skroutz&source=shopflix&min=99999999');
  await expect(page.locator('main a[href^="/search?q=rtx"]:not([href*=source])').filter({ hasText: /Καθαρισμός φίλτρων|Clear filters/ })).toBeVisible();
});

test('header Enter searches every category; empty and failure states recover', async ({ page }) => {
  await page.goto('/search');
  await expect(page.locator('main')).toContainText(/Γράψε ένα μοντέλο|Enter a model/);
  const box = page.locator('header input[role=combobox]:visible');
  await box.fill('rtx');
  await box.press('Enter');
  await expect(page).toHaveURL(/\/search\?q=rtx$/);
  await expect(page.locator('.search-results > li').first()).toBeVisible();
  await page.route('**/data/search.json*', (route) => route.fulfill({ status: 503, body: '{}' }));
  await page.reload();
  await expect(page.locator('main [role=alert]')).toBeVisible();
  await page.unroute('**/data/search.json*');
  await page.locator('main [role=alert] button').click();
  await expect(page.locator('.search-results > li').first()).toBeVisible();
});

for (const width of [360, 768, 1440]) {
  test(`search and info pages fit ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const route of ['/search?q=rtx', '/contact', '/privacy', '/about', '/how-prices', '/parts']) {
      await page.goto(route);
      await expect(page.locator('main h1').first()).toBeVisible();
      if (route.startsWith('/search')) await expect(page.locator('.search-results > li').first()).toBeVisible();
      else if (route !== '/parts') await expect(page.locator('main article h2').first()).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      if (route === '/contact') { await expect(page.locator('main a[href="mailto:PioFthina@proton.me"]').first()).toBeVisible(); await expect(page.locator('main form')).toHaveCount(0); }
      if (width === 360 || width === 1440) await page.screenshot({ path: `test-results/task6/${width}-${route.split('?')[0].slice(1)}.png`, fullPage: true });
    }
  });
}

test('Greek search and information remain readable at 360px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.addInitScript(() => localStorage.setItem('lang', 'el'));
  for (const route of ['/search?q=rtx', '/contact', '/privacy', '/about', '/how-prices', '/parts']) {
    await page.goto(route);
    await expect(page.locator('main h1').first()).toBeVisible();
    if (route.startsWith('/search')) {
      await expect(page.locator('.search-results > li').first()).toBeVisible();
      await expect(page.locator('.search-toolbar [role=status]')).toHaveText(/^[\d.]+\s+τιμές\s+από\s+\d+\s+πηγές\s+για\s+«rtx»$/);
      await page.locator('.search-filters-toggle').click(); // below 1024 px the filters sit behind a button
      for (const touch of [page.locator('.search-filters fieldset label').first(), page.locator('.search-result-name').first()]) expect((await touch.boundingBox())!.height).toBeGreaterThanOrEqual(43.9);
    } else if (route !== '/parts') await expect(page.locator('main article h2').first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: `test-results/task6/el-360-${route.split('?')[0].slice(1)}.png`, fullPage: true });
  }
});
