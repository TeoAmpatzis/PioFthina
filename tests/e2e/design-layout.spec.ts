/* global document, window, getComputedStyle */
import { expect, test } from '@playwright/test';

test.beforeEach(({ page }) => page.addInitScript(() => localStorage.setItem('lang', 'el')));

// V4 (Main board): the header's glass bar sits 24 px outside the content (1376 px wide, at least 8 px from the window;
// a flat full-width bar on phones, NavMob), and the footer has its own 1320 px column with 32 px padding (16 on phones).
const barLeft = (w: number) => (w < 768 ? 0 : Math.max(8, (w - 1376) / 2));
const footLeft = (w: number) => Math.max(0, (w - 1320) / 2) + (w < 768 ? 16 : 32);
test('shared shell: header bar, main and footer at the reference widths', async ({ page }) => {
  for (const [width, left] of [[360, 16], [390, 16], [820, 24], [951, 24], [959, 24], [960, 24], [961, 24], [1023, 24], [1024, 24], [1366, 24], [1440, 56], [1920, 296], [2560, 616], [3840, 1256]] as const) {
    await page.setViewportSize({ width, height: 1000 });
    // /parts: the text pages and the 404 are full bleed since the V4 Pages board (their own 1200 px frame), like the home.
    await page.goto('/parts');
    await page.locator('main h1').waitFor();
    const positions = await page.evaluate(() => {
      const main = document.querySelector('main')!;
      const header = document.querySelector('header .shell-bar')!;
      const footer = document.querySelector('footer > div')!;
      const contentLeft = (el: Element) => el.getBoundingClientRect().left + parseFloat(getComputedStyle(el).paddingLeft);
      return { header: header.getBoundingClientRect().left, main: contentLeft(main), footer: contentLeft(footer), overflow: document.documentElement.scrollWidth > window.innerWidth };
    });
    expect(positions, `${width}px shell`).toEqual({ header: barLeft(width), main: left, footer: footLeft(width), overflow: false });
  }
});

// The 404 is the short page (App.tsx SHORT_PAGE): /contact stopped fitting 1000 px once the V3 header, footer and
// status card came in (natural height ~1083-1107 px), and it only passed when measured before its lazy text arrived.
test('short pages keep the footer at the viewport bottom without an extra screen of whitespace', async ({ page }) => {
  // 1100, not 1000: the V4 header + 404 + footer is ~1022 px tall, so at 1000 the footer ends below the window, not at it.
  await page.setViewportSize({ width: 1440, height: 1100 });
  // CI tests the pinned data (.ci-data-ref), which ages past the 24 h stale mark; the footer then adds a "some prices are
  // old" line (+22 px). Set the clock one hour after the newest source time so the test does not depend on the data's age.
  const manifest = (await (await page.request.get('/data/manifest.json')).json()) as { cats: Record<string, { sources?: Record<string, { updatedAt: string | null }> }> };
  const newest = Math.max(...Object.values(manifest.cats).flatMap((c) => Object.values(c.sources ?? {}).map((s) => (s.updatedAt ? Date.parse(s.updatedAt) : 0))));
  await page.clock.setFixedTime(newest + 3_600_000);
  await page.goto('/no-such-page');
  await page.locator('main h1').waitFor();
  await page.waitForLoadState('networkidle');
  const footer = await page.locator('footer').boundingBox();
  expect(footer!.y + footer!.height).toBeCloseTo(1100, 0);
});

// Late content (the contact text's lazy chunk, the manifest that fills the footer's status card, /parts on a phone
// with its families closed) must not move a footer that is in view: it starts below the first screen.
for (const [path, width, height, late] of [['/contact', 1440, 1000, ['**/assets/InfoPage-*.js', '**/data/manifest.json*']], ['/parts', 360, 780, ['**/data/manifest.json*']]] as const) {
  test(`${path} at ${width}px keeps the footer below the first screen while late content loads`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    let release = () => {};
    const stalled = new Promise<void>(resolve => { release = resolve; });
    for (const url of late) await page.route(url, async route => { await stalled; await route.continue(); });
    try {
      await page.goto(path);
      await page.locator('main h1').waitFor();
      expect((await page.locator('footer').boundingBox())!.y).toBeGreaterThanOrEqual(height);
      release();
      await page.waitForLoadState('networkidle');
      expect((await page.locator('footer').boundingBox())!.y).toBeGreaterThanOrEqual(height);
    } finally {
      release();
    }
  });
}

test('loading a data page reserves space so the footer cannot shift inside the first viewport', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  let release = () => {};
  const stalled = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/data/case/list.v2.json*', async route => { await stalled; await route.continue(); });
  try {
    const request = page.waitForRequest('**/data/case/list.v2.json*');
    await page.goto('/case');
    await request;
    const footer = await page.locator('footer').boundingBox();
    expect(footer!.y).toBeGreaterThanOrEqual(900);
  } finally {
    release();
  }
});

test('360px Greek shell keeps compact controls and complete category labels', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/parts');
  await page.locator('main h1').waitFor();
  await expect(page.locator('header')).toHaveCSS('height', '64px'); // V4 NavMob: a flat 64 px bar
  await expect(page.locator('header a[href="/builder"]')).toBeHidden();
  // Phones see the families first; the categories open inside the page.
  await page.locator('main').getByRole('button', { name: /Εξαρτήματα PC/ }).click();
  const labels = await page.locator('main a[href="/gpu"] span.font-semibold').evaluateAll(nodes => nodes.map(node => ({ text: node.textContent, clipped: node.scrollWidth > node.clientWidth })));
  expect(labels).toEqual([{ text: 'Κάρτες γραφικών', clipped: false }]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('mobile search closes with Escape and returns keyboard focus to its opener', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/');
  // V4 (NavMob): the phone header shows a search field «Ψάξε προϊόν» that opens the search panel.
  const opener = page.locator('header').getByRole('button', { name: 'Ψάξε προϊόν', exact: true });
  await opener.click();
  const dialog = page.getByRole('dialog', { name: 'Αναζήτηση', exact: true });
  await expect(dialog.getByRole('combobox')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
});

test('mobile search traps focus and keeps Greek suggestions inside the viewport', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/');
  await page.locator('header').getByRole('button', { name: 'Ψάξε προϊόν', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Αναζήτηση', exact: true });
  await dialog.getByRole('combobox').fill('rtx 50');
  await expect(dialog.getByRole('option').first()).toBeVisible();
  const last = dialog.getByRole('button', { name: 'Καθαρισμός αναζήτησης', exact: true });
  await last.focus();
  await page.keyboard.press('Tab');
  await expect(dialog.getByRole('button', { name: 'Πίσω', exact: true })).toBeFocused();
  expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
});

// V4 home (Main / T_Main / M_Main boards): the hero is full bleed with the board's own edge (1320 px wide, 32 px padding; 16 px
// on phones), and the form's controls are touch-sized on phones and tablets (the slider's track is excluded, its thumb is 30 px).
test('home hero aligns with the board and its form is touch-sized', async ({ page }) => {
  for (const [width, left] of [[360, 16], [820, 32], [1440, 92]] as const) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await page.locator('main h1').waitFor();
    const r = await page.evaluate(() => ({
      h1: Math.round(document.querySelector('main h1')!.getBoundingClientRect().left),
      controls: [...document.querySelectorAll('.home-form button, .home-form a')].map(el => Math.round(el.getBoundingClientRect().height)),
      overflow: document.documentElement.scrollWidth > window.innerWidth,
    }));
    expect(r.h1, `${width}px h1`).toBe(left);
    expect(r.overflow, `${width}px overflow`).toBe(false);
    if (width < 1024) for (const h of r.controls) expect(h, `${width}px control`).toBeGreaterThanOrEqual(44);
  }
});

// UI/UX audit 2026-12-07 (F-01, F-02, F-03): the category mosaic closes its grid (the build
// tile spans 2 of 4 columns; on phones the odd last tile takes the whole row) and a section heading keeps its gap.
test('home category mosaic has no empty cell', async ({ page }) => {
  for (const width of [390, 820, 1100, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await page.locator('#home-cats').waitFor();
    const empty = await page.evaluate(() => {
      const grid = document.querySelector('.home-mosaic')!;
      const style = getComputedStyle(grid);
      const box = grid.getBoundingClientRect();
      const px = (list: string) => list.split(' ').map(parseFloat);
      const cols = px(style.gridTemplateColumns);
      const rows = px(style.gridTemplateRows);
      const colGap = parseFloat(style.columnGap);
      const rowGap = parseFloat(style.rowGap);
      const tiles = [...grid.children].map((li) => li.getBoundingClientRect());
      const missing: string[] = [];
      let y = box.top;
      rows.forEach((h, r) => {
        let x = box.left;
        cols.forEach((w, c) => {
          const cx = x + w / 2;
          const cy = y + h / 2;
          if (!tiles.some((t) => cx > t.left && cx < t.right && cy > t.top && cy < t.bottom)) missing.push(`row ${r + 1} col ${c + 1}`);
          x += w + colGap;
        });
        y += h + rowGap;
      });
      return missing;
    });
    expect(empty, `${width}px mosaic`).toEqual([]);
  }
});

test('home section heading keeps a gap above its lead paragraph', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.locator('#home-tools').waitFor();
  const gap = await page.evaluate(() => {
    const h = document.querySelector('#home-tools')!;
    return h.nextElementSibling!.getBoundingClientRect().top - h.getBoundingClientRect().bottom;
  });
  expect(gap).toBeGreaterThanOrEqual(8);
});

test('catalogue cards of one row end on the same line, whatever their price lines', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/gpu');
  await page.locator('ul.catalogue-cards .cv-item').first().waitFor();
  const rows = await page.evaluate(() => {
    const byTop = new Map<number, number[]>();
    for (const item of [...document.querySelectorAll('ul.catalogue-cards > .cv-item')].slice(0, 12)) {
      const card = item.getBoundingClientRect();
      const cta = item.querySelector('.cv-cta')!.getBoundingClientRect();
      const key = Math.round(card.top + window.scrollY);
      byTop.set(key, [...(byTop.get(key) ?? []), Math.round(card.bottom - cta.bottom)]);
    }
    return [...byTop.values()];
  });
  expect(rows.length).toBeGreaterThan(0);
  for (const distances of rows) expect(new Set(distances).size, `CTA distance to the card bottom ${distances}`).toBe(1);
});

// F-08: below 560 px the builder's Copy list / Copy link / New PC are 46 px icons, but Share keeps its words (the icon
// rule used to match the Share button too, squeezing «Κοινοποίηση» into a 46 px square).
test('builder Share button keeps its label on a phone', async ({ page }) => {
  for (const width of [320, 390, 540]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/builder?mode=quick&v=2&cpu=missing&n.cpu=Old%20CPU');
    const share = page.locator('.bld-acts [data-share-open]').first();
    await expect(share).toBeVisible();
    // The words must fit inside the button: the text's own box ends before the button's right edge.
    const fit = await share.evaluate((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      const text = range.getBoundingClientRect();
      const box = el.getBoundingClientRect();
      return { width: box.width, spare: box.right - text.right };
    });
    expect(fit.width, `Share width at ${width}`).toBeGreaterThan(90);
    expect(fit.spare, `Share label inside the button at ${width}`).toBeGreaterThanOrEqual(0);
  }
});

// F-09: the deal badge's help bubble (role=tooltip) was only `visibility:hidden`, so it still took room: on a 320 px
// phone the catalogue scrolled sideways by up to ~30 px because of the bubbles of the right-hand column's cards.
test('catalogue and home do not scroll sideways on a 320 px phone (hidden help bubbles take no room)', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  for (const route of ['/gpu', '/deals']) {
    await page.goto(route);
    await expect(page.locator('main h1').first()).toBeVisible();
    await expect(page.getByRole('tooltip', { includeHidden: true }).first()).toBeAttached();
    const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(extra, `sideways scroll on ${route}`).toBeLessThanOrEqual(0);
  }
});

// F-10: the builder's «Peripherals» tiles (art + name + arrow in a 2-column grid) left 15–50 px for the name on a phone:
// «Headphones» was cut and the tiles pushed the page ~2 px sideways at 320 px.
test('builder peripheral tiles show their whole name and do not scroll the page on phones', async ({ page }) => {
  for (const width of [320, 390, 430, 520]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/builder?mode=quick');
    const names = page.locator('.bld-peri__name');
    await expect(names.first()).toBeVisible();
    const cut = await names.evaluateAll((els) => els.filter((el) => el.scrollWidth > el.clientWidth + 1).map((el) => el.textContent));
    expect(cut, `cut peripheral names at ${width}`).toEqual([]);
    const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(extra, `sideways scroll at ${width}`).toBeLessThanOrEqual(0);
  }
});
