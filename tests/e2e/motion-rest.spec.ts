// QA §4.5, the rest of the motion table: every M id moves, starts within 100 ms of the click and lasts at most 400 ms;
// with «reduce motion» the same clicks move nothing. Motion is recorded as it starts (element.animate, CSS animations
// and transitions, View Transitions), so a 120 ms fade cannot be missed by a slow runner.
import { expect, test, type Page } from '@playwright/test';

interface Rec {
  node: Element | null;
  /** The node and its ancestors as they were then: a fading copy (.cv-ghost) may be gone by the time we look. */
  path: Element[];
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
  const add = (node: Element | null, kind: Rec['kind'], ms: number, delay = 0) => {
    const path: Element[] = [];
    for (let n = node; n; n = n.parentElement) path.push(n);
    w.__motion.push({ node, path, kind, at: performance.now() + delay, ms });
  };
  const animate = Element.prototype.animate;
  Element.prototype.animate = function (frames, options) {
    add(this, 'animate', Number(typeof options === 'number' ? options : (options?.duration ?? 0)));
    return animate.call(this, frames, options);
  };
  const ms = (list: string) => Math.max(...list.split(',').map((s) => (s.trim().endsWith('ms') ? parseFloat(s) : parseFloat(s) * 1000)));
  // A CSS animation is also noted as the change creates it, like an element.animate call: `animationstart` comes a frame
  // or more later, and on a runner without a GPU one frame of a full page can take longer than the whole 100 ms.
  const made = new WeakSet<Animation>();
  new MutationObserver(() => {
    for (const a of document.getAnimations()) {
      if (made.has(a) || !(a instanceof CSSAnimation)) continue;
      made.add(a);
      const t = a.effect!.getTiming();
      if (a.pending && t.iterations !== Infinity) add((a.effect as KeyframeEffect).target, 'animation', Number(t.duration), t.delay);
    }
  }).observe(document, { childList: true, subtree: true, attributes: true });
  document.addEventListener('animationstart', (e) => {
    const s = getComputedStyle(e.target as Element, e.pseudoElement || null);
    if (s.animationIterationCount !== 'infinite') add(e.target as Element, 'animation', ms(s.animationDuration));
  }, true);
  document.addEventListener('transitionrun', (e) => add(e.target as Element, 'transition', ms(getComputedStyle(e.target as Element, e.pseudoElement || null).transitionDuration)), true);
  const view = document.startViewTransition?.bind(document);
  if (view) document.startViewTransition = (update) => (add(null, 'view', 220), view(update));
};

/** Runs `act`, then waits for motion on `target` (a selector: the element or an ancestor; 'view' = a page cross-fade). */
async function moves(page: Page, target: string, act: () => Promise<unknown>, starts = 100) {
  await page.evaluate(() => ((window as unknown as W).__motion = []));
  await act();
  const found = () =>
    page.evaluate((sel) => {
      const w = window as unknown as W;
      return w.__motion
        .filter((r) => (sel === 'view' ? r.kind === 'view' : r.path.some((n) => n.matches(sel))) && r.ms > 0 && r.at >= w.__act)
        .map((r) => ({ after: r.at - w.__act, ms: r.ms }));
    }, target);
  await expect.poll(async () => (await found()).length, { message: `${target} moves` }).toBeGreaterThan(0);
  const all = await found();
  expect(Math.min(...all.map((r) => r.after)), `${target} starts`).toBeLessThan(starts);
  expect(Math.max(...all.map((r) => r.ms)), `${target} lasts`).toBeLessThanOrEqual(400);
}

/** The same click with «reduce motion»: nothing on `target` takes any time. */
async function still(page: Page, target: string, act: () => Promise<unknown>) {
  await page.evaluate(() => ((window as unknown as W).__motion = []));
  await act();
  await page.waitForTimeout(400);
  const n = await page.evaluate((sel) => (window as unknown as W).__motion.filter((r) => (sel === 'view' ? r.kind === 'view' : r.path.some((n) => n.matches(sel))) && r.ms > 1).length, target);
  expect(n, `${target} stays still`).toBe(0);
}

/**
 * A native <details> (Chromium sends no transition events for ::details-content): its height passes through values
 * between the start and the end. With «reduce motion» it jumps.
 */
async function rolls(page: Page, sel: string, check: Check) {
  const target = page.locator(sel).first();
  await target.locator('summary').first().scrollIntoViewIfNeeded();
  await target.evaluate((el) => {
    const seen = [el.getBoundingClientRect().height];
    (window as unknown as { __heights: number[] }).__heights = seen;
    const from = performance.now();
    const tick = () => {
      seen.push(el.getBoundingClientRect().height);
      if (performance.now() - from < 2000) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await target.locator('summary').first().click();
  await page.waitForTimeout(600);
  const h = await page.evaluate(() => (window as unknown as { __heights: number[] }).__heights);
  const between = h.filter((x) => Math.abs(x - h[0]) > 2 && Math.abs(x - h[h.length - 1]) > 2).length;
  expect(Math.abs(h[h.length - 1] - h[0]), `${sel} opened or closed`).toBeGreaterThan(10);
  if (check === moves) expect(between, `${sel} rolls`).toBeGreaterThan(0);
  else expect(between, `${sel} jumps`).toBe(0);
}

type Check = typeof moves;
/** Gaming, 1.200 € on the start screen, then «Build it for me»: the part list with its checks and cards. */
const autoBuild = async (page: Page) => {
  await page.goto('/builder');
  await page.locator('.bld-use').first().click();
  await page.locator('#budget').fill('1200');
  await page.locator('.bld-act--cta').click();
  await page.locator('.bld-passes summary').waitFor({ timeout: 30_000 });
};
const rows = '[data-product-key]';
const open = async (page: Page, url: string, ready: string) => {
  await page.goto(url);
  await page.locator(ready).first().waitFor({ timeout: 20_000 });
};

/** Drops checked a minute ago, in two categories (so the tabs show): the pinned CI data is too old for any (dealIsFresh). */
async function freshDrops(page: Page) {
  const checkedAt = new Date(Date.now() - 60_000).toISOString();
  const deals = ['gpu', 'cpu'].map((cat) => ({ href: `/${cat}/test`, cat, name: `Test ${cat}`, source: 'skroutz', date: checkedAt.slice(0, 10), checkedAt, price: 80, median: 100, percent: 20, n: 20, pts: [100, 80], img: null }));
  await page.route('**/data/home.json*', async (route) => route.fulfill({ json: { ...(await (await route.fetch()).json()), deals } }));
}

const CASES: Record<string, (page: Page, check: Check) => Promise<void>> = {
  'M12 the menu backdrop fades in': async (page, check) => {
    await open(page, '/gpu', rows);
    await check(page, '.shell-scrim', () => page.locator('header button[aria-controls][aria-expanded]').first().click());
  },
  'M6 cards to table': async (page, check) => {
    await open(page, '/gpu', rows);
    await check(page, '.catalogue-results', () => page.locator('.cv-view [role=radio]').nth(1).click());
  },
  'M9 see more filter values': async (page, check) => {
    await open(page, '/gpu', rows);
    const more = page.locator('.catalogue-sidebar .cv-sec__body:not([hidden]) .cv-more').first();
    await check(page, '.cv-fold', () => more.click());
    await check(page, '.cv-fold', () => more.click());
  },
  'M15 a version of offers opens and closes': async (page, check) => {
    await open(page, '/gpu', rows);
    await page.locator('a[data-product-link]').first().click();
    const row = page.locator('.product-grow[aria-expanded="false"]').first();
    await row.waitFor({ timeout: 20_000 });
    const panel = await page.locator('.product-group button.product-grow').evaluateAll((all) => all.findIndex((b) => b.getAttribute('aria-expanded') === 'false'));
    const button = page.locator('.product-group button.product-grow').nth(panel);
    await check(page, '.ui-fold', () => button.click());
    await check(page, '.ui-fold', () => button.click());
    await expect(button).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('.product-group button.product-grow[aria-expanded="false"] + .ui-fold')).toHaveCount(0);
  },
  'M15 a spec group closes': async (page, check) => {
    await open(page, '/gpu', rows);
    await page.locator('a[data-product-link]').first().click();
    await page.locator('.product-spec-group summary').first().waitFor({ timeout: 20_000 });
    await rolls(page, '.product-spec-group', check);
  },
  'M16 a question opens and closes': async (page, check) => {
    await open(page, '/gpu', rows);
    await page.locator('a[data-product-link]').first().click();
    const q = page.locator('.product-faq-item button').nth(1);
    await q.waitFor({ timeout: 20_000 });
    await q.scrollIntoViewIfNeeded();
    await check(page, '.product-faq', () => q.click());
    await check(page, '.product-faq', () => q.click());
    await expect(page.locator('.product-faq-a')).toHaveCount(1);
  },
  'M17 the resolution and the cost line grow in': async (page, check) => {
    await open(page, '/builder', '.bld-use');
    await check(page, '.ui-fold', () => page.locator('.bld-use').first().click());
    await page.locator('.bld-notice .tabular-nums').first().waitFor(); // shown once the index file is in: the cost line reads it
    await check(page, '.ui-fold', () => page.locator('#budget').fill('1200'));
  },
  'M18 «Build it for me» cross-fades': async (page, check) => {
    await open(page, '/builder', '.bld-use');
    await page.locator('.bld-use').first().click();
    await page.locator('#budget').fill('1200');
    await page.waitForTimeout(800);
    await check(page, 'view', () => page.locator('.bld-act--cta').click());
  },
  'M13 a theme switch replays no entry animation': async (page) => {
    await open(page, '/gpu', rows);
    await page.locator('a[data-product-link]').first().click();
    const history = page.locator('[data-price-history]');
    await history.scrollIntoViewIfNeeded({ timeout: 20_000 });
    await history.locator('[data-range]').first().click();
    await history.locator('.ui-swap svg').first().waitFor({ timeout: 20_000 });
    await page.waitForTimeout(600);
    await page.evaluate(() => ((window as unknown as W).__motion = []));
    await page.locator('.shell-header button.shell-ib.shell-wide').click();
    await page.waitForTimeout(900);
    await expect(page.locator('html[data-switching]')).toHaveCount(0);
    const replayed = await page.evaluate(() => (window as unknown as W).__motion.filter((r) => r.kind === 'animation' && r.node !== document.documentElement /* the fade itself */).map((r) => r.node?.getAttribute('class')));
    expect(replayed).toEqual([]);
  },
  'M23 compare: down to one product': async (page, check) => {
    await open(page, '/gpu', rows);
    for (let i = 0; i < 2; i++) await page.locator('[data-compare-ref]').nth(i).click();
    await page.locator('[data-compare-open]').click();
    await expect(page.locator('[data-compare-table]')).toHaveAttribute('data-n', '2', { timeout: 20_000 });
    await page.waitForTimeout(600);
    await check(page, '.cmp-one', () => page.locator('.cmp-x').first().click());
  },
  'M18 builder screens cross-fade': async (page, check) => {
    await open(page, '/builder', '.bld-use');
    await check(page, 'view', () => page.locator('button.bld-act', { hasText: /Λίστα/ }).click());
    await check(page, 'view', () => page.locator('.bld-tool').filter({ hasText: /budget/ }).click());
  },
  'M19 steps, the guide line and another shop': async (page, check) => {
    await open(page, '/builder?step=cpu', '#step-title button');
    await check(page, '.ui-fold', () => page.locator('#step-title button').click());
    await check(page, '.ui-fold', () => page.locator('#step-title button').click());
    await check(page, '.ui-fold', () => page.locator('.bld-tip').click());
    await autoBuild(page);
    const other = page.locator('[data-shop-choice] > button').first();
    await other.scrollIntoViewIfNeeded();
    await check(page, '.ui-fold', () => other.click());
  },
  'M27 the picker changes its cards': async (page, check) => {
    await open(page, '/builder?step=cpu', '[data-picker] > ul > li');
    await check(page, '[data-picker] ul', () => page.locator('[data-picker] select').selectOption({ index: 1 }));
    await expect(page.locator('[data-picker] .cv-ghost')).toHaveCount(0);
  },
  'M20 builder details and the resolution': async (page, check) => {
    await autoBuild(page);
    for (const sel of ['.bld-power__more', '.builder-purchase', '.bld-passes']) await rolls(page, sel, check);
    const res = page.locator('[data-tier-card] .bld-seg__opt[aria-pressed="false"]').first();
    await res.scrollIntoViewIfNeeded();
    // The click rebuilds the three builds first, so the fade starts that much later than elsewhere.
    await check(page, '[data-tier-card] ul', () => res.click(), 250);
  },
  'M11 the menu changes group': async (page, check) => {
    await open(page, '/gpu', rows);
    await page.locator('.shell-header button', { hasText: /Κατηγορίες/ }).click();
    await page.locator('.shell-mega__group').first().waitFor();
    await page.waitForTimeout(400);
    await check(page, '.shell-mega__main', () => page.locator('.shell-mega__group').nth(1).click());
  },
  'M13 theme and language cross-fade': async (page, check) => {
    await open(page, '/gpu', rows);
    await check(page, 'view', () => page.locator('.shell-header button.shell-ib.shell-wide').click());
    await expect(page.locator('html[data-switching]')).toHaveCount(0);
    await check(page, 'view', () => page.locator('.shell-header button.shell-ib', { hasText: /^EL/ }).click());
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  },
  'M14 the chart range': async (page, check) => {
    await open(page, '/gpu', rows);
    await page.locator('a[data-product-link]').first().click();
    const range = page.locator('[data-price-history] [data-range="30"]');
    await range.waitFor({ timeout: 20_000 });
    await range.scrollIntoViewIfNeeded();
    await page.locator('[data-price-history] svg').first().waitFor({ timeout: 20_000 });
    await check(page, '.product-chart-room', () => range.click());
  },
  'M21 a use and an amount on the home page': async (page, check) => {
    await open(page, '/', '.pcstage-card');
    await page.locator('[data-home-stage="build"]').waitFor({ timeout: 20_000 });
    await check(page, '.pcstage-card', () => page.locator('.home-presets button').last().click());
    await check(page, '.pcstage-card', () => page.locator('.home-uses button').nth(1).click());
  },
  'M22 the falling-now tabs': async (page, check) => {
    await freshDrops(page);
    await open(page, '/', '.home-hero');
    const tab = page.locator('section[aria-labelledby="home-drops"] [role="tab"], section[aria-labelledby="home-drops"] .home-head button').nth(1);
    await tab.waitFor({ timeout: 20_000 });
    await tab.scrollIntoViewIfNeeded();
    await check(page, '.home-deals', () => tab.click());
  },
  'M23 compare: only differences, a column goes': async (page, check) => {
    await open(page, '/gpu', rows);
    for (let i = 0; i < 3; i++) await page.locator('[data-compare-ref]').nth(i).click();
    await page.locator('[data-compare-open]').click();
    const table = page.locator('[data-compare-table]');
    await expect(table).toHaveAttribute('data-n', '3', { timeout: 20_000 });
    await page.waitForTimeout(600);
    await check(page, '[data-compare-table]', () => page.getByRole('button', { name: /διαφορές/ }).or(page.getByRole('switch', { name: /διαφορές/ })).first().click());
    await check(page, '[data-compare-table]', () => page.locator('.cmp-x').first().click());
  },
  'M24 the list tabs': async (page, check) => {
    await open(page, '/gpu', rows);
    await page.locator('a[data-product-link]').first().click();
    await page.locator('.product-heart button').click({ timeout: 20_000 });
    await page.goto('/list');
    const tab = page.locator('.list-tabs button').nth(1);
    await tab.waitFor({ timeout: 20_000 });
    await check(page, '.list-main', () => tab.click());
  },
  'M25 suggestions while typing': async (page, check) => {
    await open(page, '/gpu', rows);
    const box = page.locator('.shell-header [role="combobox"]');
    await box.fill('rtx');
    await page.locator('[role="option"]').first().waitFor({ timeout: 20_000 });
    await page.waitForTimeout(400);
    await check(page, '[role="listbox"]', () => box.fill('rx'));
  },
  'M26 deals filters fade without a gap': async (page, check) => {
    await open(page, '/deals', '.deals-grid a.deals-name'); // the skeleton has .deals-name too
    await page.locator('.deals-count').scrollIntoViewIfNeeded();
    // Another order: the cards on screen are others, or elsewhere.
    await check(page, '.deals-grid', () => page.locator('.deals-sort:not(.deals-kind) select').selectOption('cheap'));
    await expect(page.locator('.deals-grid .cv-ghost')).toHaveCount(0);
    // A filter that changes the cards on any data: ours come first, so «declared by the shop» leaves none of those on screen.
    // (A higher minimum drop can keep the same first cards, and then nothing should move.)
    await check(page, '.deals-grid', () => page.locator('.deals-kind select').selectOption('declared'));
  },
  'M30 «Add to build» grows the check section': async (page, check) => {
    // A part other than a card: a card is picked on an offer, not from the header.
    await open(page, '/cpu', rows);
    await page.locator('a[data-product-link]').first().click();
    const add = page.locator('[data-fit-header="add"]');
    await add.waitFor({ timeout: 20_000 });
    await page.waitForTimeout(1500); // the check's chunk
    await check(page, '.ui-fold', () => add.click());
  },
  'M31 the heart pops on and off': async (page, check) => {
    await open(page, '/gpu', rows);
    await page.locator('a[data-product-link]').first().click();
    const heart = page.locator('.product-heart button');
    await heart.waitFor({ timeout: 20_000 });
    await check(page, '.product-heart', () => heart.click());
    await page.waitForTimeout(400);
    await check(page, '.product-heart', () => heart.click());
    await expect(heart).toHaveAttribute('aria-pressed', 'false');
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

// The small controls that changed colour in one frame on hover (QA 4.5): each has a colour or shadow transition.
const SOFT: [string, string[]][] = [
  ['/gpu?brand=amd', ['.cv-opt', '.cv-filters input.ui-check', '.cv-sec__head', '.cv-more', '.cv-clear', '.cv-switch']],
  ['/deals', ['a.deals-name', '.deals-seg .ui-seg__opt']],
  ['/search?q=rtx', ['.search-filters input.ui-check', '.search-filters input.ui-field', '.search-clear']],
  ['product', ['.product-grow[aria-expanded]', '.product-spec-group > summary', '.product-nav-bar > a']],
];
test('the small controls change colour softly', async ({ page }) => {
  for (const [path, list] of SOFT) {
    if (path === 'product') {
      await open(page, '/gpu', rows);
      await page.locator('a[data-product-link]').first().click();
    } else await page.goto(path);
    for (const sel of list) {
      const el = page.locator(sel).first();
      await el.waitFor({ state: 'attached', timeout: 20_000 });
      const soft = await el.evaluate((node) => {
        const c = getComputedStyle(node);
        return /color|box-shadow/.test(c.transitionProperty) && parseFloat(c.transitionDuration) + c.transitionDuration.split(',').reduce((a, x) => a + parseFloat(x), 0) > 0;
      });
      expect(soft, `${path} ${sel}`).toBe(true);
    }
  }
});

for (const [name, run] of Object.entries(CASES)) {
  test(name, ({ page }) => run(page, moves));
  test(`${name}: still with reduced motion`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await run(page, still);
  });
}
