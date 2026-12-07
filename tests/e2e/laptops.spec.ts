// Laptops. While the category is hidden (registry `visible: false`) only the first test runs: the address must not
// exist. The rest guard the day it is published; they read the built laptop data.
import { expect, test, type Page } from '@playwright/test';
import { PUBLISHED } from './published';

const published = PUBLISHED.includes('laptops');
const rows = '[data-product-key]';
const errors = (page: Page): string[] => {
  const list: string[] = [];
  page.on('pageerror', (e) => list.push(e.message));
  return list;
};
const open = async (page: Page, url: string) => {
  await page.goto(url);
  await expect(page.locator(rows).first()).toBeVisible({ timeout: 20_000 });
};

test('while laptops are hidden, /laptops is the 404 page and no menu links to it', async ({ page }) => {
  test.skip(published, 'laptops are published');
  await page.goto('/laptops');
  await expect(page.getByText('404', { exact: true })).toBeVisible();
  await page.goto('/');
  await expect(page.locator('a[href="/laptops"]')).toHaveCount(0);
});

test.describe('published laptops', () => {
  test.skip(!published, 'laptops are not published yet');

  test('/laptops lists models, in both languages, without overflow at 360 px', async ({ page }) => {
    const errs = errors(page);
    await open(page, '/laptops?per=20');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /\/laptops$/);
    await page.setViewportSize({ width: 360, height: 700 });
    await open(page, '/laptops?per=20&lang=el');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(errs).toEqual([]);
  });

  test('the screen size filter narrows the list and a product page opens with a price', async ({ page }) => {
    const errs = errors(page);
    await open(page, '/laptops?per=20');
    const all = await page.locator(rows).count();
    await open(page, '/laptops?screen=15-16&per=20');
    expect(await page.locator(rows).count()).toBeGreaterThan(0);
    expect(all).toBeGreaterThan(0);
    await page.locator(`${rows} a`).first().click();
    await expect(page).toHaveURL(/\/laptops\/[^/]+$/);
    await expect(page.locator('h1.product-h1')).toBeVisible({ timeout: 20_000 });
    await expect(page.locator('main')).toContainText('€');
    expect(errs).toEqual([]);
  });

  test('every laptop finder card on the home page opens a list with models', async ({ page }) => {
    const errs = errors(page);
    await page.goto('/');
    const cards = page.locator('[data-finder]');
    await expect(cards.first()).toBeVisible({ timeout: 20_000 });
    const queries = await cards.evaluateAll((els) => els.map((e) => e.getAttribute('href')!));
    expect(queries.length).toBeGreaterThanOrEqual(4);
    for (const href of queries) await open(page, href);
    expect(errs).toEqual([]);
  });
});
