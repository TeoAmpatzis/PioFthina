// Renders every brand file from the logo's own shapes (src/ui/logos.tsx), with Playwright (no Python).
//   npx tsx scripts/brand/render.mts [--icons]
//   no flag: everything; --icons: only the favicons and app icons.
// public/: favicon.svg (the sheet's favicon: gradient symbol on a dark rounded tile, light and dark tabs alike),
// favicon-32.png, apple-touch-icon.png (180, square: iOS rounds it), icon-512.png, og.png (1200 × 630 social image).
// public/brand/: versions for use outside the site (README, social profiles): the wordmark on light and
// on dark backgrounds (PNG, 2×), the symbol on light and on dark (SVG + 512 px PNG), and the sheet's monochrome
// versions in white (symbol-mono SVG + PNG, wordmark-mono PNG on the dark page).
// Logo of the owner's brand sheet (2026-11-29, local/design/brand/new-logo-sheet.png): traced symbol + the word in
// Plus Jakarta Sans outlines (logos.tsx WORD); the og text is Commissioner (self-hosted in public/fonts, SIL OFL).
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';
import { BRAND, MARK, WORD, faviconSvg, symbolSvg } from '../../src/ui/logos';

const ROOT = resolve(import.meta.dirname, '../..');
const PUBLIC = join(ROOT, 'public');
const BRAND_DIR = join(PUBLIC, 'brand');
mkdirSync(BRAND_DIR, { recursive: true });

// Page colours (src/ui/tokens.css): the dark page #120B09, ink on dark #FFF4EA; on light the sheet's ink #1A1210.
const C = { page: '#120B09', ink: '#FFF4EA', inkLight: BRAND.ink };

/** The wordmark at `px` font size, «Pio» in `color` (the site's lockup, logos.tsx MARK); `mono`: all of it in `color`. */
const wordmark = (px: number, color: string, mono = false) =>
  `<span style="display:inline-flex;align-items:center;gap:${MARK.gap * px}px;color:${color}">${symbolSvg(Math.round(MARK.symbol * px), mono ? color : undefined)}` +
  `<svg viewBox="${WORD.box}" style="width:${MARK.wordW * px}px;height:${MARK.wordH * px}px"><linearGradient id="w"><stop stop-color="${BRAND.orange}"/>` +
  `<stop offset=".5" stop-color="${BRAND.coral}"/><stop offset="1" stop-color="${BRAND.pink}"/></linearGradient>` +
  `<path d="${WORD.pio}" fill="currentColor"/><path d="${WORD.fthina}" fill="${mono ? 'currentColor' : 'url(#w)'}"/></svg></span>`;

const fonts = ['latin', 'greek']
  .map((s) => `@font-face{font-family:Commissioner;font-weight:100 900;src:url(${pathToFileURL(join(PUBLIC, 'fonts', `commissioner-5.3.0-${s}.woff2`)).href}) format('woff2')}`)
  .join('');
const page = (body: string, css = '') => `<!doctype html><meta charset="utf-8"><style>${fonts}html,body{margin:0}body{font-family:Commissioner,sans-serif}${css}</style>${body}`;

const tmp = join(tmpdir(), `brand-${process.pid}`);
mkdirSync(tmp, { recursive: true });
const browser = await chromium.launch();

async function shot(name: string, html: string, width: number, height: number, transparent = false) {
  const file = join(tmp, `${name.replace(/[\\/]/g, '_')}.html`);
  writeFileSync(file, html);
  const p = await browser.newPage({ viewport: { width, height } });
  await p.goto(pathToFileURL(file).href);
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: name, omitBackground: transparent, clip: { x: 0, y: 0, width, height } });
  await p.close();
  console.log('wrote', name.replace(ROOT, '').replace(/\\/g, '/'));
}

// Favicons and app icons: the sheet's dark rounded tile; the app icons are full squares (iOS / Android round them).
const favicon = faviconSvg();
writeFileSync(join(PUBLIC, 'favicon.svg'), favicon + '\n');
console.log('wrote /public/favicon.svg');
await shot(join(PUBLIC, 'favicon-32.png'), page(favicon.replace('<svg ', '<svg width="32" height="32" ')), 32, 32, true);
const appIcon = (s: number) => page(`<div style="width:${s}px;height:${s}px;background:${BRAND.ink};display:grid;place-items:center">${symbolSvg(Math.round(s * 0.72))}</div>`);
await shot(join(PUBLIC, 'apple-touch-icon.png'), appIcon(180), 180, 180);
await shot(join(PUBLIC, 'icon-512.png'), appIcon(512), 512, 512);
if (process.argv.includes('--icons')) {
  await browser.close();
  rmSync(tmp, { recursive: true, force: true });
  process.exit(0);
}

// Social image: the wordmark on the dark page with the sheet's warm glow, the site's line below it.
await shot(
  join(PUBLIC, 'og.png'),
  page(
    `<div class="og">${wordmark(96, C.ink)}<p class="t">Τιμές εξαρτημάτων PC στην Ελλάδα · PC Builder</p><p class="f">Σύγκρινε τιμές από 5 ελληνικές πηγές τιμών.</p></div>`,
    `.og{width:1200px;height:630px;box-sizing:border-box;padding:0 96px;display:flex;flex-direction:column;justify-content:center;gap:28px;color:${C.ink};background:radial-gradient(900px 600px at 0% 0%,rgba(255,138,0,.26),transparent 62%),radial-gradient(700px 500px at 100% 100%,rgba(233,30,99,.22),transparent 62%),${C.page}}.og p{margin:0}.t{font-size:44px;font-weight:700;line-height:1.2}.f{font-size:30px;color:#E0CFC4}`,
  ),
  1200,
  630,
);

// Versions for outside the site.
for (const [name, fg, bg] of [
  ['wordmark-on-light', C.inkLight, '#FFFFFF'],
  ['wordmark-on-dark', C.ink, C.page],
] as const) {
  await shot(join(BRAND_DIR, `${name}.png`), page(`<div style="width:1200px;height:300px;display:grid;place-items:center;background:${bg}">${wordmark(120, fg)}</div>`), 1200, 300);
}
await shot(join(BRAND_DIR, 'wordmark-mono.png'), page(`<div style="width:1200px;height:300px;display:grid;place-items:center;background:${C.page}">${wordmark(120, '#FFFFFF', true)}</div>`), 1200, 300);
for (const [name, fill] of [
  ['symbol-on-light', undefined],
  ['symbol-on-dark', undefined],
  ['symbol-mono', '#FFFFFF'],
] as const) {
  writeFileSync(join(BRAND_DIR, `${name}.svg`), symbolSvg(undefined, fill) + '\n');
  await shot(join(BRAND_DIR, `${name}.png`), page(symbolSvg(512, fill)), 512, 512, true);
}
await browser.close();
rmSync(tmp, { recursive: true, force: true });
