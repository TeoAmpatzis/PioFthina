import { expect, test } from '@playwright/test';

const partners = ['Zotac', 'MSI', 'Gigabyte', 'ASUS'];
const listings = partners.map((partner, i) => ({
  id: `p${i}`, source: 'skroutz', title: `${partner} RTX 5060 8GB`, url: `https://example.com/${i}`, price: 300 + i * 10, shipping: 3, total: 303 + i * 10, merchant: null,
  chip: 'RTX 5060', brand: 'NVIDIA', partner, vram: 8, memType: 'GDDR7', lengthMm: 200 + i, shopCount: 1, scrapedAt: '',
}));

for (const width of [360, 1366]) {
  for (const theme of ['dark', 'light']) {
    test(`maker chips filter the versions, ${width}px ${theme}`, async ({ page }, info) => {
      await page.setViewportSize({ width, height: 1000 });
      const manifest = await (await page.request.get('/data/manifest.json')).json();
      const entry = { key: 'maker-test', chip: 'RTX 5060', slug: 'maker-test', photo: false, listings, history: [], dips: [], imported: null, parts: {}, variants: [], variantLabel: null, variantOrder: null, alternatives: [] };
      await page.route(/\/data\/gpu\/model\/\d+\.json/, (route) => route.fulfill({ json: { builtAt: manifest.builtAt, sources: {}, models: { 'maker-test': entry } } }));
      await page.addInitScript((t) => { localStorage.clear(); localStorage.setItem('lang', 'en'); localStorage.setItem('theme', t); }, theme);
      await page.goto('/gpu/maker-test');
      const offers = page.locator('.product-offers');
      const chips = offers.locator('.product-makers button');
      await expect(chips).toHaveCount(5);
      await expect(chips.first()).toHaveText('All');
      const sub = await offers.locator('.product-sub').textContent();
      await chips.nth(2).click();
      await expect(chips.nth(2)).toHaveAttribute('aria-pressed', 'true');
      await expect(offers).toHaveAttribute('data-groups', '4');
      await expect(offers).toHaveAttribute('data-shown', '1');
      await expect(offers.locator('.product-ship')).toBeVisible(); // the section's chrome stays: still a 4-version product
      await expect(offers.locator('.product-sub')).toHaveText(sub!);
      expect((await chips.nth(2).boundingBox())!.height).toBeGreaterThanOrEqual(width < 768 ? 44 : 32);
      await offers.screenshot({ path: info.outputPath(`chips-${width}-${theme}.png`) });
      await chips.first().click();
      await expect(offers).toHaveAttribute('data-shown', '4');
    });
  }
}

test('a processor page has no maker chips', async ({ page }) => {
  const manifest = await (await page.request.get('/data/manifest.json')).json();
  const cpu = (id: string, packaging: string | null) => ({ id, source: 'skroutz', title: `Chip ${id}`, url: `https://example.com/${id}`, price: 100, shipping: null, total: null, merchant: null, chip: 'Chip', brand: 'AMD', socket: 'AM4', packaging, cores: 4, shopCount: 1, scrapedAt: '' });
  const entry = { key: 'cpu-test', chip: 'Chip', slug: 'cpu-test', photo: false, listings: [cpu('a', 'Box'), cpu('b', 'Tray'), cpu('c', null)], history: [], dips: [], imported: null, parts: {}, variants: [], variantLabel: null, variantOrder: null, alternatives: [] };
  await page.route(/\/data\/cpu\/model\/\d+\.json/, (route) => route.fulfill({ json: { builtAt: manifest.builtAt, sources: {}, models: { 'cpu-test': entry } } }));
  await page.goto('/cpu/cpu-test');
  await expect(page.locator('.product-offers')).toBeVisible();
  await expect(page.locator('.product-makers')).toHaveCount(0);
});
