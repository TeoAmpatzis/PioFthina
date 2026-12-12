// Screenshot gallery of a running site on many devices (read-only; only writes into --out) and an overflow check at the breakpoints.
//   node scripts/checks/device-gallery.mjs [baseUrl] [--out dir] [--only deviceName] [--overflow]
// baseUrl defaults to the live site. Gallery (default): per device x theme (dark, light) x page, three viewport-sized PNGs
// (not fullPage, so the fixed header / bottom bar stay where they really are): top, one and two viewports down.
// Output `<out>/<device>/<theme>/<nn>-<page>-<top|down1|down2>.png` and `<out>/index.html` (a static contact sheet, theme and
// device switches in plain CSS). --out defaults to `gallery-out` (git-ignored). A page that throws, times out, answers with an error or
// has an empty <main> (reloaded once first) gets no PNG, is logged, listed in red in index.html and makes the exit code 1.
// --overflow: no screenshots; per page and width (319 ... 1280) horizontal overflow like mobile-audit.mjs (document wider than the
// window, the offending element, elements clipped by an overflow ancestor ignored). Table on stdout, exit code 1 when any page overflows.
// Emulation: Chromium for all; phones / tablets are touch + isMobile (the iPad Pro has no hover), iPhone 15 gets a 47 / 34 px safe area.
// Needs @playwright/test (a dev dependency) and its chromium (`npx playwright install chromium`).
/* global document, window, innerWidth, getComputedStyle -- measure() runs in the page */
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const BASE = (args.find((a, i) => !a.startsWith('--') && !['--out', '--only'].includes(args[i - 1])) ?? 'https://gpu-prices-gr.vercel.app').replace(/\/$/, '');
const OUT = opt('--out') ?? 'gallery-out';
const ONLY = opt('--only');
const OVERFLOW = args.includes('--overflow');
const CONCURRENCY = 4; // contexts at once

const DEVICES = [
  { name: 'iPhone SE', w: 375, h: 553, dpr: 2, screen: [375, 667], touch: true },
  { name: 'iPhone 15', w: 393, h: 659, dpr: 3, screen: [393, 852], touch: true, safe: { top: 47, bottom: 34, left: 0, right: 0 } },
  { name: 'Pixel 7', w: 412, h: 839, dpr: 2.625, screen: [412, 915], touch: true },
  { name: 'Galaxy S24', w: 360, h: 780, dpr: 3, screen: [360, 780], touch: true },
  { name: 'iPad Mini portrait', w: 768, h: 1024, dpr: 2, screen: [768, 1024], touch: true },
  { name: 'iPad Pro 11 landscape', w: 1194, h: 834, dpr: 2, screen: [1194, 834], touch: true },
  { name: 'Laptop 1100', w: 1100, h: 800, dpr: 1, screen: [1100, 800] },
  { name: 'Desktop 1440', w: 1440, h: 900, dpr: 1, screen: [1440, 900] },
];
const THEMES = ['dark', 'light'];
const WIDTHS = [319, 320, 359, 360, 379, 380, 479, 480, 767, 768, 1023, 1024, 1099, 1100, 1279, 1280];
const PAGES = [
  ['home', '/'], ['gpu', '/gpu'], ['product', null], ['builder', '/builder'], ['guide', '/guide'],
  ['deals', '/deals'], ['compare', '/compare'], ['search', '/search?q=ssd'], ['parts', '/parts'],
];
const SHOTS = ['top', 'down1', 'down2'];

// Runs `fn` over `items`, `n` at a time.
const pool = async (items, n, fn) => { const q = [...items]; await Promise.all(Array.from({ length: n }, async () => { for (let it; (it = q.shift()); ) await fn(it); })); };
const settle = async (page, ms) => { await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {}); await page.waitForTimeout(ms); };
// True when <main> has real text (every page, empty states included, says more than 40 characters).
const rendered = (page) => page.waitForFunction(() => (document.querySelector('main')?.innerText.trim().length ?? 0) > 40, null, { timeout: 15000 }).then(() => true, () => false);

// Runs in the page; same overflow rule as mobile-audit.mjs.
function measure() {
  const vw = innerWidth;
  const sel = (el) => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).slice(0, 3).join('.') : '');
  const clipped = (el) => {
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      if (/(auto|scroll|hidden|clip)/.test(getComputedStyle(p).overflowX)) {
        const r = p.getBoundingClientRect();
        if (r.left >= -1 && r.right <= vw + 1) return true;
      }
    }
    return false;
  };
  const overflow = [];
  for (const el of document.querySelectorAll('body *')) {
    const r = el.getBoundingClientRect();
    if (r.width <= 1 || r.height <= 1) continue;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    if ((r.right > vw + 1 || r.left < -1) && cs.position !== 'fixed' && !clipped(el)) overflow.push(`${sel(el)} ${Math.round(r.left)}..${Math.round(r.right)}`);
  }
  return { vw, scrollWidth: document.documentElement.scrollWidth, overflow: overflow.slice(0, 3) };
}

const browser = await chromium.launch();

// The first product link of /gpu, so every page of the run opens the same product.
const first = await browser.newPage();
let productPath = '/gpu/rx-9070-xt-16gb';
try {
  await first.goto(BASE + '/gpu', { waitUntil: 'load', timeout: 45000 });
  productPath = new URL(await first.locator('[data-product-link]').first().getAttribute('href', { timeout: 30000 }), BASE).pathname;
} catch (e) { console.log(`no [data-product-link] on /gpu (${String(e).slice(0, 80)}), using ${productPath}`); }
await first.close();
const pages = PAGES.map(([slug, path], i) => ({ slug, path: path ?? productPath, nn: String(i + 1).padStart(2, '0') }));
console.log(`${BASE} product page: ${productPath}`);

if (OVERFLOW) {
  const rows = {}; // page slug -> width -> {scrollWidth, vw, overflow} | {error}
  await pool(WIDTHS, CONCURRENCY, async (w) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: 800 }, isMobile: w < 1024, hasTouch: w < 1024, deviceScaleFactor: 1, reducedMotion: 'reduce', locale: 'el-GR' });
    for (const p of pages) {
      const page = await ctx.newPage();
      try {
        const res = await page.goto(BASE + p.path, { waitUntil: 'load', timeout: 45000 });
        if (!res?.ok()) throw new Error(`HTTP ${res?.status()}`); // a page that did not load has nothing to measure
        await settle(page, 1000);
        ((rows[p.slug] ??= {})[w]) = await page.evaluate(measure);
      } catch (e) { ((rows[p.slug] ??= {})[w]) = { error: String(e).slice(0, 100) }; }
      await page.close();
    }
    await ctx.close();
  });
  let failed = false;
  console.log(['page'.padEnd(8), ...WIDTHS.map((w) => String(w).padStart(5))].join(' '));
  for (const p of pages) {
    const cells = WIDTHS.map((w) => { const m = rows[p.slug]?.[w]; return !m || m.error ? 'ERR' : m.scrollWidth > m.vw || m.overflow.length ? 'OVER' : 'ok'; });
    console.log([p.slug.padEnd(8), ...cells.map((c) => c.padStart(5))].join(' '));
  }
  for (const p of pages) for (const w of WIDTHS) {
    const m = rows[p.slug]?.[w];
    if (!m || m.error) { failed = true; console.log(`ERR  ${p.slug} @${w}: ${m?.error ?? 'not measured'}`); } // nothing measured is a failure, not a pass
    else if (m && (m.scrollWidth > m.vw || m.overflow.length)) { failed = true; console.log(`OVER ${p.slug} @${w}: scrollWidth ${m.scrollWidth} > ${m.vw}; ${m.overflow.join(' | ') || 'no single element found'}`); }
  }
  await browser.close();
  process.exit(failed ? 1 : 0);
}

const devices = DEVICES.filter((d) => !ONLY || d.name.toLowerCase() === ONLY.toLowerCase());
if (!devices.length) { console.log(`no device "${ONLY}"; known: ${DEVICES.map((d) => d.name).join(', ')}`); await browser.close(); process.exit(1); }
const dirName = (d) => d.name.toLowerCase().replace(/\W+/g, '-');
const shots = []; // {dev, theme, slug, nn, file}[] written this run
const failures = [];
const t0 = Date.now();
await pool(devices.flatMap((d) => THEMES.map((theme) => ({ d, theme }))), CONCURRENCY, async ({ d, theme }) => {
  const dir = join(OUT, dirName(d), theme);
  mkdirSync(dir, { recursive: true });
  const ctx = await browser.newContext({
    viewport: { width: d.w, height: d.h }, screen: { width: d.screen[0], height: d.screen[1] }, deviceScaleFactor: d.dpr,
    isMobile: !!d.touch, hasTouch: !!d.touch, reducedMotion: 'reduce', locale: 'el-GR', colorScheme: theme,
  });
  await ctx.addInitScript((t) => { try { localStorage.setItem('theme', t); } catch { /* storage blocked */ } }, theme);
  for (const p of pages) {
    const page = await ctx.newPage();
    try {
      if (d.safe) await (await ctx.newCDPSession(page)).send('Emulation.setSafeAreaInsetsOverride', { insets: d.safe });
      const res = await page.goto(BASE + p.path, { waitUntil: 'load', timeout: 45000 });
      if (!res?.ok()) throw new Error(`HTTP ${res?.status()}`);
      await settle(page, 1500);
      // A page that has not rendered (a lazy chunk or data that was slow under load) would be saved as a blank PNG: reload once, else fail it.
      if (!(await rendered(page))) { await page.reload({ waitUntil: 'load', timeout: 45000 }); await settle(page, 1500); }
      if (!(await rendered(page))) throw new Error('page did not render (main is empty)');
      for (const [i, pos] of SHOTS.entries()) {
        if (i) { await page.evaluate((y) => window.scrollTo(0, y), i * d.h); await settle(page, 700); } // scrolling wakes lazy sections
        const file = `${p.nn}-${p.slug}-${pos}.png`;
        await page.screenshot({ path: join(dir, file) });
        shots.push({ dev: d, theme, slug: p.slug, nn: p.nn, pos, file: `${dirName(d)}/${theme}/${file}` });
      }
    } catch (e) {
      failures.push(`${d.name} ${theme} ${p.path}: ${String(e).slice(0, 120)}`);
      console.log(`FAIL ${d.name} ${theme} ${p.path}: ${String(e).slice(0, 120)}`);
    }
    await page.close();
  }
  await ctx.close();
  console.log(`done ${d.name} ${theme}`);
});
await browser.close();

// Contact sheet: one section per page, one card per device and theme with its three shots. Switches are radio inputs + :has().
const di = (d) => devices.indexOf(d);
const sections = pages.map((p) => {
  const cards = devices.flatMap((d) => THEMES.map((theme) => {
    const imgs = shots.filter((s) => s.dev === d && s.theme === theme && s.slug === p.slug).sort((a, b) => SHOTS.indexOf(a.pos) - SHOTS.indexOf(b.pos))
      .map((s) => `<a href="${s.file}"><img src="${s.file}" alt="${s.pos}" loading="lazy" title="${s.pos}"></a>`).join('');
    return imgs ? `<figure data-dev="${di(d)}" data-theme="${theme}"><figcaption>${d.name} <small>${d.w}x${d.h} @${d.dpr}x, ${theme}</small></figcaption><div>${imgs}</div></figure>` : '';
  })).join('\n');
  return `<section><h2>${p.nn} ${p.slug} <small>${p.path}</small></h2><div class="grid">${cards}</div></section>`;
}).join('\n');
const radio = (name, id, label, checked) => `<input type="radio" name="${name}" id="${id}"${checked ? ' checked' : ''}><label for="${id}">${label}</label>`;
const css = `
body{margin:0;font:14px system-ui,sans-serif;background:#16161a;color:#eee}
nav{position:sticky;top:0;z-index:2;background:#16161a;padding:8px 16px;border-bottom:1px solid #333;display:flex;flex-wrap:wrap;gap:4px 14px}
nav input{position:absolute;opacity:0}nav label{padding:3px 9px;border:1px solid #444;border-radius:12px;cursor:pointer}
nav input:checked+label{background:#ff6a3d;border-color:#ff6a3d;color:#111}nav input:focus-visible+label{outline:2px solid #fff}
section{padding:0 16px 16px}h2 small,figcaption small{color:#999;font-weight:400}.grid{display:flex;flex-wrap:wrap;gap:16px}
figure{margin:0}figure div{display:flex;gap:6px;margin-top:4px}img{height:360px;width:auto;display:block;border:1px solid #333}
body:has(#th-dark:checked) [data-theme=light],body:has(#th-light:checked) [data-theme=dark]{display:none}
${devices.map((d, i) => `body:has(#d-${i}:checked) [data-dev]:not([data-dev="${i}"]){display:none}`).join('\n')}`;
const nav = `<nav>${radio('th', 'th-dark', 'dark', true)}${radio('th', 'th-light', 'light')} <span></span> ${radio('dv', 'd-all', 'all devices', true)}${devices.map((d, i) => radio('dv', `d-${i}`, d.name)).join('')}</nav>`;
const note = failures.length ? `<p style="padding:0 16px;color:#f88">${failures.length} page(s) failed: ${failures.join('; ').replace(/</g, '&lt;')}</p>` : '';
writeFileSync(join(OUT, 'index.html'), `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Device gallery</title><style>${css}</style>${nav}${note}${sections}</html>`);
console.log(`${shots.length} PNGs, ${failures.length} failed pages, ${Math.round((Date.now() - t0) / 1000)} s -> ${join(OUT, 'index.html')}`);
process.exit(failures.length ? 1 : 0); // like --overflow: a page with no screenshot is a failure, not a pass
