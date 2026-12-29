// QA §4.5, the rest of the motion table: every M id moves, starts within 100 ms of the click and lasts at most 400 ms;
// with «reduce motion» the same clicks move nothing. Motion is recorded as it starts (element.animate, CSS animations
// and transitions, View Transitions), so a 120 ms fade cannot be missed by a slow runner.
import { expect, test, type Page } from '@playwright/test';

interface Rec {
  node: Element | null;
  kind: 'animate' | 'animation' | 'transition' | 'view';
  at: number;
  ms: number;
}
type W = Window & { __motion: Rec[]; __act: number };

const record = () => {
  const w = window as unknown as W;
  w.__motion = [];
  w.__act = 0;
  // The click (or key, or typed letter) the next records are measured from.
  for (const type of ['click', 'input', 'keydown']) window.addEventListener(type, () => (w.__act = performance.now()), true);
  const add = (node: Element | null, kind: Rec['kind'], ms: number) => w.__motion.push({ node, kind, at: performance.now(), ms });
  const animate = Element.prototype.animate;
  Element.prototype.animate = function (frames, options) {
    add(this, 'animate', Number(typeof options === 'number' ? options : (options?.duration ?? 0)));
    return animate.call(this, frames, options);
  };
  const ms = (list: string) => Math.max(...list.split(',').map((s) => (s.trim().endsWith('ms') ? parseFloat(s) : parseFloat(s) * 1000)));
  document.addEventListener('animationstart', (e) => {
    const s = getComputedStyle(e.target as Element, e.pseudoElement || null);
    if (s.animationIterationCount !== 'infinite') add(e.target as Element, 'animation', ms(s.animationDuration));
  }, true);
  document.addEventListener('transitionrun', (e) => add(e.target as Element, 'transition', ms(getComputedStyle(e.target as Element, e.pseudoElement || null).transitionDuration)), true);
  const view = document.startViewTransition?.bind(document);
  if (view) document.startViewTransition = (update) => (add(null, 'view', 220), view(update));
};

/** Runs `act`, then waits for motion on `target` (a selector: the element or an ancestor; 'view' = a page cross-fade). */
async function moves(page: Page, target: string, act: () => Promise<unknown>) {
  await page.evaluate(() => ((window as unknown as W).__motion = []));
  await act();
  const found = () =>
    page.evaluate((sel) => {
      const w = window as unknown as W;
      return w.__motion
        .filter((r) => (sel === 'view' ? r.kind === 'view' : !!r.node?.closest(sel)) && r.ms > 0 && r.at >= w.__act)
        .map((r) => ({ after: r.at - w.__act, ms: r.ms }));
    }, target);
  await expect.poll(async () => (await found()).length, { message: `${target} moves` }).toBeGreaterThan(0);
  const all = await found();
  expect(Math.min(...all.map((r) => r.after)), `${target} starts`).toBeLessThan(100);
  expect(Math.max(...all.map((r) => r.ms)), `${target} lasts`).toBeLessThanOrEqual(400);
}

/** The same click with «reduce motion»: nothing on `target` takes any time. */
async function still(page: Page, target: string, act: () => Promise<unknown>) {
  await page.evaluate(() => ((window as unknown as W).__motion = []));
  await act();
  await page.waitForTimeout(400);
  const n = await page.evaluate((sel) => (window as unknown as W).__motion.filter((r) => (sel === 'view' ? r.kind === 'view' : !!r.node?.closest(sel)) && r.ms > 1).length, target);
  expect(n, `${target} stays still`).toBe(0);
}

type Check = typeof moves;
const rows = '[data-product-key]';
const open = async (page: Page, url: string, ready: string) => {
  await page.goto(url);
  await page.locator(ready).first().waitFor({ timeout: 20_000 });
};

const CASES: Record<string, (page: Page, check: Check) => Promise<void>> = {
  'M12 the menu backdrop fades in': async (page, check) => {
    await open(page, '/gpu', rows);
    await check(page, '.shell-scrim', () => page.locator('header button[aria-controls][aria-expanded]').first().click());
  },
  'M6 cards to table': async (page, check) => {
    await open(page, '/gpu', rows);
    await check(page, '.catalogue-results', () => page.locator('.cv-view [role=radio]').nth(1).click());
  },
  'M7 page 2': async (page, check) => {
    await open(page, '/gpu', rows);
    await check(page, '.catalogue-results', () => page.locator('.cv-pager__step').last().click());
    await expect(page).toHaveURL(/page=2/);
  },
};

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(record);
});

for (const [name, run] of Object.entries(CASES)) {
  test(name, ({ page }) => run(page, moves));
  test(`${name}: still with reduced motion`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await run(page, still);
  });
}
