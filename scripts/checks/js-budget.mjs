// scripts/checks/js-budget.mjs — first-load JS per page (static imports of the entry + the page's chunk), gzip KB.
// Needs a build with `build.manifest` (vite.config.ts). Usage: npm run build && node scripts/checks/js-budget.mjs [dist]
// shortcut: counts static imports only, not what a page fetches after paint (P4-010 measures to network idle).
import { readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { gzipSync } from 'node:zlib';

export const LIMIT_KB = 200;
// G9 (owner, 2026-11-18): the builder is held to 150 KB total, every other page to 110 KB.
// Task 3.4 (owner, 2026-11-20: a page may go above 110 up to 200 KB when a task cannot fit, with the measurement in its report): the list's
// heart, badge and page are lazy, and the shell's share of them is 0.2 KB; category was at 109.9, now 110.2.
// Task 4.2 (same rule): /guide is its own lazy chunk; its route, lazy import and page title add 0.26 KB to the shell, which took
// product from 109.8 to 110.1 (category 110.3 → 110.5, home 80.0 → 80.2).
// Task 4.3 (same rule): the V3 home's quick line, its form name and the trust sentence are in the shell (the home paints with the
// first script); compare measured 110.021 (109.9 before the task).
// Task 5.1 (same rule): the V3 info pages reuse the UI's own rule texts and numbers (tier help, price headline, deal badges and
// thresholds, the 90-day median), so those small modules became shared chunks of their own instead of living inside one page's
// chunk; with the new page titles, subtitles and the 404 sentence in the shell, category measured 111.6 (110.8 before) and product
// 111.5 (110.3 before). Home 80.5 -> 80.9, info 90.0 -> 101.6 (limit 110).
// Task 6.2 (same rule): the header's theme button (icon, popover glue, 4 strings) is in the shell; the three choices (ThemeRadios) and
// src/lib/theme.ts are chunks loaded on first open / after the first paint, so they cost nothing here. category measured 112.26 (111.7
// before), product 112.10 (111.5), compare 111.48 (110.9): limits 113 / 113 / 112. Home 81.5, builder 99.3.
// V4 Phase 2 (decision 22, same rule): the home's hero form is in the shell and everything else is one lazy chunk; the shell's
// share is that chunk's preload list (__vite__mapDeps: 13 chunk names, hashes do not compress). Measured with the sections
// stubbed: home 80.8, category 112.7, product 112.6; with the real sections: home 81.08, category 113.12, product 113.06.
// Limits 113.5 / 113.5.
// V4 Phase 3A (decision 22, same rule): the category page's body is its own lazy chunk (category 113.1 -> 96.6), but the V4
// filter rules (named choices with an older link's "≥ N" kept, the GPU chip tree, OC/white/water from titles, the quick
// chips' model filter) live in src/lib/categoryRules.ts, which the compare page reads through CATEGORIES: compare measured
// 112.4 (111.7 before; the help lines were moved into the category chunk to keep it at that). Category 97.4. Compare limit 112.5.
// 2026-11-29 (owner): every limit raised to 200 KB. Measured then: product 119.1, info 112.6, guide 111.8, category 105.2, builder 105.5,
// deals 102.9, list 104.1, search 95.9, compare 90.6, home 87.7 (the old limits tripped CI on product, info and guide).
export const LIMITS = { builder: 200, category: 200, product: 200, compare: 200 };
export const PAGES = {
  home: [],
  category: ['src/shell/CategoryPage.tsx'],
  product: ['src/components/product/ModelPage.tsx'],
  builder: ['src/components/Builder.tsx'],
  search: ['src/components/search/SearchPage.tsx'],
  compare: ['src/components/compare/ComparePage.tsx'],
  deals: ['src/components/deals/DealsPage.tsx'],
  list: ['src/components/mylist/MyListPage.tsx'],
  guide: ['src/components/guide/GuidePage.tsx'],
  info: ['src/components/InfoPage.tsx'],
};

/** The JS files of the entry and of `keys`, with everything they import statically, each once. */
export function closure(manifest, keys) {
  const seen = new Set();
  const walk = (k) => {
    if (seen.has(k) || !manifest[k]) return;
    seen.add(k);
    for (const i of manifest[k].imports ?? []) walk(i);
  };
  for (const [k, v] of Object.entries(manifest)) if (v.isEntry) walk(k);
  for (const k of keys) walk(k);
  return [...seen].map((k) => manifest[k].file).filter((f) => f.endsWith('.js'));
}

// A page that shares code with another page gets a chunk keyed "_<Name>-<hash>.js" instead of its source path: find it by name.
// A page that resolves to nothing throws: a silent miss would measure the home page instead.
function resolveKey(manifest, key) {
  if (manifest[key]) return key;
  const name = basename(key).replace(/\.\w+$/, '');
  const found = Object.keys(manifest).find((k) => manifest[k].name === name);
  if (!found) throw new Error(`js-budget: no chunk for ${key} in the manifest`);
  return found;
}

export function measure(dist) {
  const manifest = JSON.parse(readFileSync(join(dist, '.vite', 'manifest.json'), 'utf8'));
  return Object.fromEntries(
    Object.entries(PAGES).map(([page, paths]) => {
      const keys = paths.map((k) => resolveKey(manifest, k));
      const bytes = closure(manifest, keys).reduce((n, f) => n + gzipSync(readFileSync(join(dist, f))).length, 0);
      return [page, bytes / 1024];
    }),
  );
}

if (process.argv[1]?.endsWith('js-budget.mjs')) {
  const kb = measure(process.argv[2] ?? 'dist');
  for (const [page, n] of Object.entries(kb)) {
    const r1 = (x) => Math.round(x * 10) / 10;
    const limit = LIMITS[page] ?? LIMIT_KB;
    const over = n > limit;
    if (over) process.exitCode = 1;
    console.log(`${page.padEnd(9)} ${String(r1(n)).padStart(6)} KB${over ? '  OVER' : ''}  limit ${limit}`);
  }
}
