// Phone audit of a running site (read-only, nothing is written): per page the document height, horizontal overflow
// (with the offending element), touch targets under 44 px, text under 12 px, layout shift (CLS), LCP and console errors.
//   node scripts/checks/mobile-audit.mjs [baseUrl] [--small] [--webkit] [--json]
// baseUrl defaults to the live site; --small uses 360x740 instead of 390x844 (iPhone 13 emulation, DPR 3, touch).
// Exit code 1 when any page overflows horizontally or logs a console / page error. Touch targets, small text and
// CLS are reported, not enforced. --webkit runs Playwright's WebKit (`npx playwright install webkit`): closer to Safari's
// engine than Chromium, but not Apple's iOS (no focus zoom, no moving Safari bars, no safe-area insets). A field under 16 px
// is listed as `zoomInputs`: iOS Safari zooms the page when one is focused. Needs @playwright/test (a dev dependency) and its chromium (`npx playwright install chromium`).
/* global document, window, innerWidth, getComputedStyle, NodeFilter -- measure() and observers() run in the page */
import { chromium, webkit, devices } from '@playwright/test';

const args = process.argv.slice(2);
const BASE = (args.find((a) => !a.startsWith('--')) ?? 'https://gpu-prices-gr.vercel.app').replace(/\/$/, '');
const SMALL = args.includes('--small');
const AS_JSON = args.includes('--json');
const WEBKIT = args.includes('--webkit');
const PAGES = [
  '/', '/gpu', '/cpu', '/monitor', '/ram', '/psu', '/mouse', '/gpu/rx-9070-xt-16gb', '/ram/ddr5-32gb-2x16gb-6000mhz-desktop',
  '/mouse/hp-z3700-wireless', '/compare', '/builder', '/guide', '/deals', '/list', '/search?q=ssd', '/parts', '/about',
];

// Runs in the page. Tap targets use the element box (a larger ::before hit area is not seen, so a few are false alarms).
function measure() {
  const vw = innerWidth;
  const doc = document.documentElement;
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
  const small = {};
  let smallCount = 0;
  for (const el of document.querySelectorAll('body *')) {
    const r = el.getBoundingClientRect();
    if (r.width <= 1 || r.height <= 1) continue;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    if ((r.right > vw + 1 || r.left < -1) && !(cs.position === 'fixed') && !clipped(el)) overflow.push(`${sel(el)} ${Math.round(r.left)}..${Math.round(r.right)}`);
    if (el.matches('a[href],button,input:not([type=hidden]),select,textarea,summary,[role=button],[role=tab],[role=switch]') && !el.disabled && (r.width < 44 || r.height < 44) && !(el.tagName === 'A' && cs.display === 'inline')) {
      const k = `${sel(el)} ${Math.round(r.width)}x${Math.round(r.height)}`;
      small[k] = (small[k] ?? 0) + 1;
      smallCount++;
    }
  }
  let smallText = 0;
  const textSizes = {};
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = walker.nextNode()); ) {
    const el = n.parentElement;
    if (!n.textContent.trim() || !el) continue;
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    if (r.width <= 1 || r.height <= 1 || cs.display === 'none' || cs.visibility === 'hidden') continue;
    if (parseFloat(cs.fontSize) < 12) { smallText++; const k = `${sel(el)} ${cs.fontSize}`; textSizes[k] = (textSizes[k] ?? 0) + 1; }
  }
  const zoomInputs = [...document.querySelectorAll('input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=range]),select,textarea')].filter((el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 1 && r.height > 1 && cs.display !== 'none' && cs.visibility !== 'hidden' && parseFloat(cs.fontSize) < 16; }).map((el) => `${sel(el)} ${getComputedStyle(el).fontSize}`);
  return {
    zoomInputs: zoomInputs.slice(0, 6),
    height: Math.max(doc.scrollHeight, document.body.scrollHeight),
    scrollWidth: doc.scrollWidth,
    vw,
    overflow: overflow.slice(0, 6),
    smallTapCount: smallCount,
    smallTaps: Object.entries(small).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => `${k} x${v}`),
    smallText,
    smallTextSamples: Object.entries(textSizes).slice(0, 4).map(([k, v]) => `${k} x${v}`),
    cls: +(window.__cls ?? 0).toFixed(3),
    lcp: window.__lcp ?? null,
  };
}

const observers = () => {
  window.__cls = 0;
  window.__lcp = null;
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true }); } catch { /* entry type not supported */ }
  try { new PerformanceObserver((l) => { const es = l.getEntries(); window.__lcp = Math.round(es[es.length - 1].startTime); }).observe({ type: 'largest-contentful-paint', buffered: true }); } catch { /* entry type not supported */ }
};

const browser = await (WEBKIT ? webkit : chromium).launch();
const results = [];
let failed = false;
for (const path of PAGES) {
  const ctx = await browser.newContext({ ...devices['iPhone 13'], ...(SMALL ? { viewport: { width: 360, height: 740 }, screen: { width: 360, height: 740 } } : { viewport: { width: 390, height: 844 }, screen: { width: 390, height: 844 } }) });
  await ctx.addInitScript(observers);
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 160)); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + String(e).slice(0, 160)));
  try {
    await page.goto(BASE + path, { waitUntil: 'load', timeout: 45000 });
    await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(2000);
    const m = await page.evaluate(measure);
    const bad = m.scrollWidth > m.vw || m.overflow.length > 0 || errors.length > 0; // zoomInputs are reported, not enforced
    if (bad) failed = true;
    results.push({ path, ...m, errors, ok: !bad });
  } catch (e) {
    failed = true;
    results.push({ path, error: String(e).slice(0, 160), ok: false });
  }
  await ctx.close();
}
await browser.close();

if (AS_JSON) console.log(JSON.stringify(results, null, 2));
else {
  console.log(`${BASE} ${SMALL ? '360x740' : '390x844'} ${WEBKIT ? 'webkit' : 'chromium'}`);
  for (const r of results) {
    if (r.error) { console.log(`FAIL ${r.path}: ${r.error}`); continue; }
    console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${r.path}  h=${r.height}px  overflow=${r.overflow.length}  tap<44=${r.smallTapCount}  text<12=${r.smallText}  cls=${r.cls}  lcp=${r.lcp}ms  errors=${r.errors.length}`);
    for (const o of r.overflow) console.log(`     overflow: ${o}`);
    for (const z of r.zoomInputs) console.log(`     input under 16px (iOS zoom): ${z}`);
    for (const e of r.errors) console.log(`     error: ${e}`);
  }
}
process.exit(failed ? 1 : 0);
