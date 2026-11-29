// Accessibility (axe-core, WCAG 2 A + AA; best-practice rules off) on every kind of page, dark and light, at 1440 and 390.
// Serious and critical violations fail the test, colour contrast included. Moderate/minor ones are not looked at here.
//
// What this spec cannot see: axe cannot decide the contrast of text over a gradient, a blob, glass or a photo (it reports those
// as "incomplete": bgGradient / bgOverlap / imgNode), so a green run says nothing about the home hero, the floating tags or
// the info-page heroes. Those were checked once (2026-11-28) by painting every incomplete node with its text hidden and
// measuring the pixels under it; the findings (light muted / faint / accent / p-text, the GPU tile count, the guide pill,
// product-page breadcrumb and price label) were fixed in tokens.css and the component CSS. Gradient headlines are large text
// (3:1) and their stops are held by tests/unit/tokens.test.ts.
// Left on purpose: the "404" in the ErrorArt of the 404 page (ported board art, about 2.9:1 in dark, and the model / mouse
// specs rely on that text); axe reports it as incomplete, so no exclusion is needed here.
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

/** Elements axe is told to skip. Keep this empty unless a violation is out of our hands, and say why next to the selector. */
const EXCLUDE: string[] = [];

const firstProductHref = async (page: Page) => {
  await page.goto('/gpu');
  const row = page.locator('[data-product-key] a[href^="/gpu/"]').first();
  await expect(row).toBeVisible({ timeout: 20_000 });
  return (await row.getAttribute('href'))!;
};

const ROUTES: { name: string; open: (page: Page) => Promise<void>; ready: string }[] = [
  { name: 'home', open: (p) => p.goto('/').then(() => undefined), ready: 'h1' },
  { name: 'category', open: (p) => p.goto('/gpu').then(() => undefined), ready: '[data-product-key]' },
  {
    name: 'product',
    open: async (p) => {
      await p.goto(await firstProductHref(p));
    },
    ready: 'h1',
  },
  { name: 'builder', open: (p) => p.goto('/builder').then(() => undefined), ready: 'h1' },
  {
    name: 'compare',
    open: async (p) => {
      await p.goto('/gpu');
      await expect(p.locator('[data-product-key]').first()).toBeVisible({ timeout: 20_000 });
      await p.locator('[data-product-key] [data-compare-ref]').nth(0).click();
      await p.locator('[data-product-key] [data-compare-ref]').nth(1).click();
      await p.goto('/compare');
    },
    ready: '[data-compare-table]',
  },
  { name: 'guide', open: (p) => p.goto('/guide').then(() => undefined), ready: 'h1' },
  { name: 'deals', open: (p) => p.goto('/deals').then(() => undefined), ready: 'h1' },
  { name: 'search', open: (p) => p.goto('/search?q=rtx').then(() => undefined), ready: 'h1' },
  { name: 'list', open: (p) => p.goto('/list').then(() => undefined), ready: 'h1' },
  { name: 'about', open: (p) => p.goto('/about').then(() => undefined), ready: 'h1' },
  { name: 'privacy', open: (p) => p.goto('/privacy').then(() => undefined), ready: 'h1' },
  { name: '404', open: (p) => p.goto('/no-such-page').then(() => undefined), ready: 'h1' },
];

for (const [size, viewport] of [
  ['1440', { width: 1440, height: 900 }],
  ['390', { width: 390, height: 844 }],
] as const) {
  for (const theme of ['dark', 'light'] as const) {
    test.describe(`axe ${theme} ${size}`, () => {
      test.use({ viewport });
      test.beforeEach(async ({ page }) => {
        await page.addInitScript((t) => {
          localStorage.setItem('lang', 'el');
          localStorage.setItem('theme', t);
        }, theme);
        // The entrance animations run only without this setting: axe would read half-faded colours.
        await page.emulateMedia({ reducedMotion: 'reduce' });
      });

      for (const r of ROUTES) {
        test(r.name, async ({ page }) => {
          await r.open(page);
          await expect(page.locator(r.ready).first()).toBeVisible({ timeout: 20_000 });
          await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
          await page.waitForLoadState('networkidle');
          await page.evaluate(() => document.fonts.ready);
          await page.waitForTimeout(400);
          let axe = new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']);
          for (const sel of EXCLUDE) axe = axe.exclude(sel);
          const { violations } = await axe.analyze();
          const bad = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
          const report = bad.map(
            (v) =>
              `${v.id} (${v.impact}): ${v.help}\n` +
              v.nodes
                .slice(0, 6)
                .map((n) => `   ${n.target.join(' ')}  ${(n.any[0]?.message ?? n.failureSummary ?? '').replace(/\s+/g, ' ').slice(0, 160)}`)
                .join('\n') +
              (v.nodes.length > 6 ? `\n   … ${v.nodes.length - 6} more` : ''),
          );
          expect(report, report.join('\n')).toEqual([]);
        });
      }
    });
  }
}
