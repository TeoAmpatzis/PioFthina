/* global window, document, localStorage, PerformanceObserver, Element */
import { expect, test, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { PUBLISHED } from './published';

// V4 home (Main / HomeB boards): the hero form (whole PC only), use tiles and a 500–3000 € slider opens the guide.
const form = (page: Page) => page.locator('.home-form');
const find = (page: Page) => form(page).locator('a.home-find');
const params = async (page: Page) => Object.fromEntries(new URL((await find(page).getAttribute('href'))!, 'https://x.test').searchParams);

for (const [width, height] of [[360, 780], [1440, 1000]] as const) test(`(α) title and the form are on the first screen at ${width}×${height}, the CTA too on desktop`, async ({ page }) => {
  await page.setViewportSize({ width, height });
  await page.addInitScript(() => localStorage.setItem('lang', 'el'));
  await page.goto('/');
  const h1 = page.locator('main h1');
  await expect(h1).toHaveText('Πες μας το budget.Βρίσκουμε το PC.');
  await expect(h1.locator('.ui-grad-text')).toHaveText('Βρίσκουμε το PC.');
  const guide = form(page).getByRole('link', { name: 'Οδηγός βήμα-βήμα' });
  await expect(guide).toHaveAttribute('href', '/guide');
  const first = width > 1000 ? [h1, form(page).locator('.home-form-head'), find(page), guide] : [h1, form(page).locator('.home-form-head')];
  for (const el of first) {
    const box = (await el.boundingBox())!;
    expect(box.y + box.height, await el.evaluate((n) => (n as Element).outerHTML.slice(0, 60))).toBeLessThanOrEqual(height);
  }
});

test('(β) «Βρες μου 3 προτάσεις» with PC / Gaming / 1.300 € opens the guide results', async ({ page }) => {
  test.setTimeout(90_000);
  await page.addInitScript(() => localStorage.setItem('lang', 'el'));
  await page.goto('/');
  await expect(form(page).getByRole('radio', { name: 'Gaming' })).toHaveAttribute('aria-checked', 'true');
  await expect(form(page).locator('output')).toHaveText(/^1\.300\s€$/); // Intl puts a no-break space before €
  await find(page).click();
  await expect(page).toHaveURL(/\/guide\?/);
  expect(Object.fromEntries(new URL(page.url()).searchParams)).toEqual({ gwhat: 'pc', guse: 'gaming', gres: '1080p', gbudget: '1300', gstep: 'results' });
  await expect(page.locator('[data-guide-card]').first()).toBeVisible({ timeout: 20_000 });
});

test('the form maps each use, the slider, the presets and to the guide keys', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('lang', 'en'));
  await page.goto('/');
  await form(page).getByRole('radio', { name: 'Home and office' }).click();
  expect(await params(page)).toEqual({ gwhat: 'pc', guse: 'everyday', gbudget: '1300', gstep: 'results' });
  await form(page).getByRole('radio', { name: 'Creating and streaming' }).click();
  expect(await params(page)).toMatchObject({ guse: 'creating', gstep: 'results' });
  // Gaming from 1.800 € is 1440p (the stage's rule too); the slider moves in 50 € steps.
  await form(page).getByRole('radio', { name: 'Gaming' }).click();
  await form(page).getByRole('group', { name: 'Quick amounts' }).getByRole('button', { name: /1,800/ }).click();
  expect(await params(page)).toEqual({ gwhat: 'pc', guse: 'gaming', gres: '1440p', gbudget: '1800', gstep: 'results' });
  const slider = form(page).getByRole('slider');
  await slider.focus();
  await page.keyboard.press('ArrowRight');
  await expect(slider).toHaveValue('1850');
  expect(await params(page)).toMatchObject({ gbudget: '1850' });
  // «Not sure» asks the use.
  await form(page).getByRole('radio', { name: 'Not sure' }).click();
  expect(await params(page)).toEqual({ gwhat: 'pc', gbudget: '1850', gstep: 'use' });
});

test('(γ) the sections follow the board order, the ready builds have 4 different names; (δ) no «ερωτήσεις» on the home page', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('lang', 'el'));
  await page.goto('/');
  await expect(page.locator('[data-home-build]')).toHaveCount(4);
  const order = await page.locator('main h2[id^="home-"]').evaluateAll((hs) => hs.map((h) => h.id));
  expect(order.filter((id) => id !== 'home-drops')).toEqual(['home-tools', 'home-finder', 'home-cats', 'home-ready', 'home-banner']); // the drops section is absent when no drop is trusted today
  if (order.includes('home-drops')) expect(order.indexOf('home-drops')).toBe(2); // after the tools and the laptop finder
  expect(await page.locator('.home-hero').evaluate((n) => n.nextElementSibling?.className)).toContain('home-stats');
  const names = await page.locator('[data-home-build] h3').allTextContents();
  expect(names).toEqual(['Σπίτι και γραφείο', 'Gaming 1080p', 'Gaming 1440p', 'Δημιουργία και streaming']);
  expect(await page.evaluate(() => document.body.textContent ?? '')).not.toMatch(/ερωτήσ/i);
  await expect(page.getByRole('link', { name: 'Ξεκίνα βήμα-βήμα' })).toHaveAttribute('href', '/guide');
});

test('«Η λίστα μου» shows the first 3 items, «Είδες πρόσφατα» the products opened here, and both hide when empty', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('lang', 'el'));
  await page.goto('/gpu');
  const link = page.locator('[data-product-link]').first();
  await expect(link).toBeVisible();
  const slug = (await link.getAttribute('href'))!.split('/')[2];
  // The product page records the visit (pfRecent:v1) after its first paint.
  await page.goto(`/gpu/${slug}`);
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('pfRecent:v1') ?? '{"items":[]}').items.map((i: { slug: string }) => i.slug))).toEqual([slug]);
  const items = [{ cat: 'gpu', slug, savedPrice: 99999 }, ...Array.from({ length: 3 }, (_, i) => ({ cat: 'gpu', slug: `no-such-card-${i}`, savedPrice: 100 }))];
  await page.evaluate((v) => localStorage.setItem('pfList:v1', v), JSON.stringify({ v: 1, items: items.map((i) => ({ ...i, savedAt: '2026-11-18' })) }));
  await page.goto('/');
  const list = page.locator('section[aria-labelledby="home-list"]');
  await expect(list.getByRole('heading', { name: 'Η λίστα μου' })).toBeVisible();
  await expect(list.locator('[data-list-item]')).toHaveCount(3);
  await expect(list.locator(`[data-list-item="gpu/${slug}"]`)).toContainText('%'); // the saved price was higher than today's
  await expect(list.getByRole('link', { name: 'Όλη η λίστα' })).toHaveAttribute('href', '/list');
  const recent = page.locator('section[aria-labelledby="home-recent"]');
  await expect(recent.locator(`a[href="/gpu/${slug}"]`)).toBeVisible();
  await recent.getByRole('button', { name: 'Καθάρισε' }).click();
  await expect(recent).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('pfRecent:v1'))).toBeNull();
  await page.evaluate(() => localStorage.setItem('pfList:v1', JSON.stringify({ v: 1, items: [] })));
  await page.goto('/');
  await expect(page.locator('[data-home-build]')).toHaveCount(4);
  await page.waitForTimeout(500);
  await expect(page.locator('.home-lists .home-card')).toHaveCount(0);
});

test('CLS stays 0 on the home page at 360 and 1440 (3 reloads each)', async ({ page }) => {
  test.setTimeout(120_000);
  await page.addInitScript(() => {
    localStorage.setItem('lang', 'el');
    const w = window as unknown as { __cls: number; __shifts: string[] };
    w.__cls = 0;
    w.__shifts = [];
    new PerformanceObserver((list) => {
      for (const e of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean; sources?: { node?: Node }[] })[]) {
        if (e.hadRecentInput) continue;
        w.__cls += e.value;
        w.__shifts.push(`${e.value.toFixed(4)} ${(e.sources ?? []).map((s) => (s.node as Element | undefined)?.className ?? '?').join(',')}`);
      }
    }).observe({ type: 'layout-shift', buffered: true });
  });
  for (const [width, height] of [[360, 780], [1440, 900]] as const) {
    await page.setViewportSize({ width, height });
    for (let run = 1; run <= 3; run++) {
      await page.goto('/');
      await expect(page.locator('[data-home-build]')).toHaveCount(4);
      await expect(page.locator('[data-home-stage="build"]')).toBeVisible();
      await page.waitForTimeout(2500);
      const r = await page.evaluate(() => ({ cls: (window as unknown as { __cls: number }).__cls, shifts: (window as unknown as { __shifts: string[] }).__shifts }));
      console.log(`CLS home ${width} run ${run}: ${r.cls.toFixed(4)} ${r.shifts.join(' | ')}`);
      expect(r.cls, r.shifts.join(' | ')).toBeLessThanOrEqual(0.001);
    }
  }
});

test('under the minimum the stage shows the closest PC and by how much it is over the budget', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('[data-home-stage="build"]')).toBeVisible();
  await page.locator('#home-budget').fill('500');
  const stage = page.locator('[data-home-stage="under"]');
  await expect(stage).toContainText('Το πιο κοντινό PC');
  await expect(stage.locator('.pcstage-tag [title]').first()).toHaveAttribute('title', /\S/);
  await expect(stage).toContainText(/[\d.]+(,\d\d)?\s€ πάνω από το budget/);
});

test('homepage loads one bounded feed and the automatic builds, without catalogues, histories or other builder data', async ({ page }) => {
  const requested: string[] = [];
  page.on('request', (request) => requested.push(new URL(request.url()).pathname));
  await page.goto('/');
  await expect(page.locator('[data-home-category]')).toHaveCount(PUBLISHED.length);
  await expect(page.locator('[data-home-build]')).toHaveCount(4);
  await expect(page.locator('[data-home-stage="build"]')).toBeVisible();
  const response = await page.request.get('/data/home.json');
  expect(gzipSync(await response.body()).length).toBeLessThanOrEqual(20 * 1024);
  // The stage reads auto.json (the builder's automatic builds) for the form's use and budget; nothing else of the builder.
  expect(requested.filter((path) => /list\.v2|\/model\/|\/builder\/(?!auto\.json$)|history\.json|pickCheck/.test(path))).toEqual([]);
  // The drops section is absent while the feed has no fresh drop.
  if (await page.locator('#home-drops').count()) await expect(page.locator('#home-drops').locator('..')).toContainText(/30/);
});

test('stale generated discount claims disappear and failed feed can retry', async ({ page }) => {
  let failed = true;
  const feed = {
    builtAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z', categories: [], builds: [], keyLabels: {}, demo: null,
    deals: [{ href: '/gpu/family', cat: 'gpu', name: 'Expired discount', source: 'skroutz', date: '2026-01-01', checkedAt: '2026-01-01T12:00:00Z', price: 80, median: 100, percent: 20, n: 20, pts: [100, 80], img: null }],
  };
  await page.route('**/data/home.json*', (route) => route.fulfill(failed ? { status: 503, body: '{}' } : { json: feed }));
  await page.addInitScript(() => localStorage.setItem('lang', 'en'));
  await page.goto('/');
  await expect(page.getByRole('alert')).toContainText('Homepage data could not be loaded');
  failed = false;
  await page.getByRole('button', { name: 'Try again', exact: true }).click();
  await expect(page.locator('#home-drops')).toHaveCount(0);
  await expect(page.getByText('Expired discount')).toHaveCount(0);
});

test('mobile delayed feed keeps the hero and the stats band where they settle', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  let release!: () => void;
  const held = new Promise<void>((resolve) => { release = resolve; });
  await page.route('**/data/home.json*', async (route) => { await held; await route.fallback(); });
  await page.goto('/');
  const stats = page.locator('.home-stats');
  await expect(stats).toBeVisible();
  const before = (await stats.boundingBox())!;
  release();
  await expect(page.locator('[data-home-build]')).toHaveCount(4);
  await expect(page.locator('[data-home-stage="build"]')).toBeVisible();
  const after = (await stats.boundingBox())!;
  expect(Math.abs(after.y - before.y)).toBeLessThan(1);
  expect(Math.abs(after.height - before.height)).toBeLessThan(1);
});

test('opening ready preview preserves named and unsaved current lists, including a previously visited builder', async ({ page }) => {
  await page.goto('/about');
  const original = { cpu: 'Ryzen 5 7600|true', budget: 1200 };
  const saved = { v: 1, active: 'mine', builds: { mine: { name: 'My PC', savedAt: '2026-11-01T12:00:00Z', build: { parts: { cpu: { key: original.cpu } }, budget: 1200 } } } };
  await page.evaluate(({ original, saved }) => {
    localStorage.setItem('lang', 'en'); localStorage.setItem('pcBuild', JSON.stringify(original)); localStorage.setItem('pcBuilds', JSON.stringify(saved));
  }, { original, saved });
  await page.goto('/builder?mode=quick');
  await expect(page.locator('[data-line=cpu]')).toContainText('7600');
  await page.getByRole('link', { name: /PioFthina, home page/ }).click();
  await expect(page.locator('[data-home-build]')).toHaveCount(4);
  const link = page.locator('[data-home-build] a[href*="v=2"]').first();
  await expect(link).toBeVisible();
  await link.click();
  await expect(page).toHaveURL(/\/builder\?v=2/);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('pcBuild')!))).toEqual(original);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('pcBuilds')!))).toEqual(saved);
  // The hero stage's «See the N parts» is the same read-only preview.
  await page.goto('/');
  await page.evaluate(() => localStorage.removeItem('pcBuilds'));
  const stage = page.locator('[data-home-stage="build"] a[href*="v=2"]');
  await expect(stage).toBeVisible();
  await stage.click();
  await expect(page).toHaveURL(/\/builder\?v=2/);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('pcBuild')!))).toEqual(original);
});

// Every element of the page sits inside the viewport (a clipped decoration in .home-hero-bg is the only exception), in both themes.
const RUNS = [
  ...(['el', 'en'] as const).flatMap((lang) => [360, 390, 820, 1440].map((width) => ({ lang, width, theme: 'dark' }))),
  ...[360, 1440].map((width) => ({ lang: 'el' as const, width, theme: 'light' })),
];
for (const { lang, width, theme } of RUNS) test(`homepage ${lang} ${width}px ${theme}`, async ({ page }) => {
  await page.setViewportSize({ width, height: 1000 });
  await page.addInitScript(([value, mode]) => { localStorage.setItem('lang', value); localStorage.setItem('theme', mode); }, [lang, theme]);
  await page.goto('/');
  await expect(page.locator('[data-home-build]')).toHaveCount(4);
  await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const outside = await page.evaluate(() =>
    [...document.querySelectorAll('.home-page *')]
      .filter((n) => !n.closest('.home-hero-bg'))
      // a pill strip that scrolls sideways (overflow-x auto) is allowed to hold items past the edge
      .filter((n) => { for (let p = n.parentElement; p && p !== document.body; p = p.parentElement) if (['auto', 'scroll'].includes(getComputedStyle(p).overflowX)) return false; return true; })
      .map((n) => ({ n, r: n.getBoundingClientRect() }))
      .filter(({ r }) => r.width > 0 && (r.left < -0.5 || r.right > innerWidth + 0.5))
      .map(({ n, r }) => `${n.tagName.toLowerCase()}.${String(n.getAttribute('class')).slice(0, 40)} ${Math.round(r.left)}..${Math.round(r.right)}`)
      .slice(0, 8),
  );
  expect(outside).toEqual([]);
  await expect(page.locator('.home-hero h1')).toBeVisible();
  mkdirSync('test-results/design-audit/home', { recursive: true });
  await page.screenshot({ path: `test-results/design-audit/home/${lang}-${width}-${theme}.png`, fullPage: true });
});

// 1000–1180 px: the lower tags rise above the taller card; none may sit under it (nor the upper ones move down).
for (const width of [1000, 1180]) {
  test(`the price card covers no part tag at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await expect(page.locator('.pcstage-tag')).toHaveCount(4);
    const covered = () => page.evaluate(() => {
      const card = document.querySelector('.pcstage-card')!.getBoundingClientRect();
      const tags = [...document.querySelectorAll('.pcstage-tag')].map((t) => t.getBoundingClientRect());
      // the float animation moves a tag a few px: 4 px of slack
      return { under: tags.filter((t) => t.bottom > card.top + 4 && t.right > card.left && t.left < card.right).length, ramOnTop: tags[1].top < tags[2].top - 200 };
    });
    await expect.poll(covered, { timeout: 20_000 }).toEqual({ under: 0, ramOnTop: true });
    // the lowest budget: the card's text is at its longest ("... over budget")
    await page.locator('input[type=range]').first().press('Home');
    await expect(page.locator('.pcstage-card .home-diff--over')).toBeVisible();
    await expect.poll(covered).toEqual({ under: 0, ramOnTop: true });
  });
}
