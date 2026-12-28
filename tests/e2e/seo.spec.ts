import { expect, test } from '@playwright/test';

import { PUBLISHED as CATS } from './published';

test('every category page has its own description and canonical', async ({ page }) => {
  const seen = new Set<string>();
  for (const c of CATS) {
    await page.goto(`/${c}`);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', new RegExp(`/${c}$`));
    seen.add((await page.locator('meta[name="description"]').getAttribute('content')) ?? '');
  }
  expect(seen.size).toBe(CATS.length);
});

test('a model page has Product JSON-LD with lowPrice', async ({ page }) => {
  await page.goto('/gpu');
  const href = await page.locator('a[href^="/gpu/"]').first().getAttribute('href');
  await page.goto(href!);
  const ld = page.locator('script[type="application/ld+json"]');
  await expect(ld).toHaveCount(1);
  const all = JSON.parse((await ld.textContent())!) as { '@type': string }[];
  expect(all.map((x) => x['@type'])).toEqual(['Product', 'BreadcrumbList']);
  const json = all[0] as unknown as { offers: { lowPrice: number; offerCount: number } };
  expect(json.offers.lowPrice).toBeGreaterThan(0);
  expect(json.offers.offerCount).toBeGreaterThan(0);
});

test('sitemap.xml is XML and robots.txt points at it', async ({ request }) => {
  const res = await request.get('/sitemap.xml');
  expect(res.status()).toBe(200);
  expect(await res.text()).toContain('<sitemapindex');
  expect(await (await request.get('/robots.txt')).text()).toContain('Sitemap:');
  expect(await (await request.get('/sitemap-gpu.xml')).text()).toContain('<urlset');
});

test('a product page keeps its own canonical when the product data does not load', async ({ page }) => {
  await page.goto('/gpu');
  const href = (await page.locator('a[href^="/gpu/"]').first().getAttribute('href'))!.split('?')[0];
  await page.route('**/data/**', (route) => route.abort());
  await page.goto(href);
  await expect(page.locator('#main button').first()).toBeVisible(); // the error state
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', new RegExp(`${href}$`));
});
