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
