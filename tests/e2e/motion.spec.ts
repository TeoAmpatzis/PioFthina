// QA §4.5 M1, M4, M10: the guide's step change, the page change and the compare tray move, and nothing is left behind.
import { expect, test } from '@playwright/test';

const rows = '[data-product-key]';
const tray = '[data-compare-tray]';

test('guide: quick Next / Back clicks are not lost or queued, the title takes the focus, the leaving copy goes away', async ({ page }) => {
  await page.goto('/guide?gwhat=pc&guse=gaming&gres=1440p&gstep=what');
  const title = page.locator('[data-guide-title]');
  const next = page.locator('[data-guide-bar] .guide-next');
  const back = page.locator('[data-guide-bar] .guide-back');
  await expect(title).toBeVisible();
  // Straight after one another, without waiting for any motion to end.
  await next.click({ force: true });
  await next.click({ force: true });
  await expect(page).toHaveURL(/gstep=res/);
  await back.click({ force: true });
  await expect(page).toHaveURL(/gstep=use/);
  await expect(title).toHaveCount(1);
  await expect(title).toBeFocused();
  await expect(page.locator('.guide-leaving')).toHaveCount(0);
});

test('a change of page cross-fades; the same page does not', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __fades: number };
    w.__fades = 0;
    const start = document.startViewTransition?.bind(document);
    if (start) document.startViewTransition = (update) => (w.__fades++, start(update));
  });
  const fades = () => page.evaluate(() => (window as unknown as { __fades: number }).__fades);
  await page.goto('/about');
  await expect(page.locator('main h1')).toBeVisible();
  await page.locator('footer a[href="/contact"]').click();
  await expect(page).toHaveURL(/\/contact$/);
  await expect(page.locator('#main')).toBeFocused();
  expect(await fades()).toBe(1);
  await page.locator('footer a[href="/about#photos"]').click();
  await expect(page).toHaveURL(/\/about#photos$/);
  expect(await fades()).toBe(2);
});

test('a slow category page shows one placeholder, shaped as filters and cards', async ({ page }) => {
  let release!: () => void;
  const held = new Promise<void>((r) => (release = r));
  await page.route('**/data/cpu/list.v2.json*', async (route) => {
    await held;
    await route.continue();
  });
  await page.goto('/about');
  await page.locator('footer a[href="/cpu"]').click();
  const loading = page.locator('main .ui-wait[role=status]');
  await expect(loading).toHaveCount(1);
  await expect(loading).toHaveCSS('display', 'grid');
  release();
  await expect(page.locator(rows).first()).toBeVisible({ timeout: 20_000 });
  await expect(loading).toHaveCount(0);
});

test('compare tray: it leaves after «Clear», the focus stays in the page, and it comes back', async ({ page }) => {
  await page.goto('/gpu');
  await expect(page.locator(rows).first()).toBeVisible({ timeout: 20_000 });
  const add = page.locator(`${rows} [data-compare-ref]`);
  await add.nth(0).click();
  await add.nth(1).click();
  await expect(page.locator(tray)).toBeVisible();
  await page.locator(`${tray} button.ui-btn`).first().click(); // «Clear»
  await expect(page.locator(tray)).toHaveCount(0);
  await expect(page.locator('#main')).toBeFocused();
  await add.nth(0).click();
  await expect(page.locator(tray)).toBeVisible();
});

test('phone with one item to compare: no tray, and the tab bar stays', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/gpu');
  await expect(page.locator(rows).first()).toBeVisible({ timeout: 20_000 });
  const add = page.locator(`${rows} [data-compare-ref]`);
  await add.nth(0).click();
  await expect(page.locator(tray)).toHaveCount(0);
  await expect(page.locator('.shell-tabs')).toBeVisible();
  await add.nth(1).click();
  await expect(page.locator(tray)).toBeVisible();
  await expect(page.locator('.shell-tabs')).toHaveCount(0);
});
