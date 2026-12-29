// Build step: derives the site's small data files from the scraper's JSON in public/data
// (src/lib/derive.ts) and refuses to publish data that looks broken.
//
// - `vite build`: writes data/<cat>/list.v2.json, data/<cat>/detail.json, data/builder/index.json,
//   data/builder/<slot>.json + <slot>-extra.json (one per builder step), data/builder/auto.json, data/<cat>/model/000…255.json (product pages) and
//   data/manifest.json into dist after comparing the counts with the live site's manifest. If a
//   category is empty or lost more than derive.MAX_DROP of its models/listings, or a current model is not
//   in exactly one model chunk, the build fails and Vercel keeps serving the previous deployment.
//   For a planned drop, tag the commit message with
//   [allow-data-drop] (scrape.yml input allow_data_drop does it) or set DATA_CHECK=off: the problems
//   are logged and the build publishes. DATA_CHECK_BASE overrides the live site address.
// - `vite` (dev): serves the same files from memory, re-derived when the scraper's files change.

import { sitemaps } from './src/lib/sitemap';
import { activeMoves, PAGE_GROUPS, productMoves, productPages, renamedAddresses, staticPages } from './src/lib/staticPages';
import { joinMovedHistory, withJoinedKeys } from './src/lib/historyJoin';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { dirname, join, relative, resolve } from 'node:path';
import type { Plugin } from 'vite';
import type { AliasFile, Category, DealsFile, History, Imported, Latest, Manifest, ModelChunk } from './src/types';
import { CATEGORIES, CATEGORY_IDS } from './src/lib/categories';
import { listingKey, suspectListings, type Suspect } from './src/lib/sanity';
import { oddAgainstPast, withDeals } from './src/lib/deals';
import { withDisplayNames } from './src/lib/displayNames';
import { VALIDATION_MODE, validateLatest } from './src/data/validate';
import { conflicts } from './src/data/validate/conflicts';
import { compatFiles } from './src/lib/compatBuild';
import { builderFiles, checkData, detailFile, listFile, manifest, modelChunks, searchFile, searchOffersFile, searchPhotosFile, withCurrentToday, withMakerTables, withSuspectLows, type CategoryInput, type ImageLookup } from './src/lib/derive';
import { photoId } from './src/lib/images';
import { SOURCE_NAMES } from './src/lib/sources';
import { aliasFile, type AliasSource, type SlugOf } from './src/data/modelAliases';
import { nameSlug } from './src/lib/slug';
import { modelChunkPath, packChunk, unpackChunk } from './src/lib/modelData';
import { homeFile } from './src/lib/homeFile';
import { dealRows } from './src/lib/dealsFile';

const DATA_DIR = join(process.cwd(), 'public', 'data');
const LIVE_SITE = 'https://piofthina.gr';

const readJson = <T>(path: string, fallback: T): T => {
  try {
    return JSON.parse(readFileSync(path, 'utf8')) as T;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return fallback;
    throw new Error(`${path}: ${(e as Error).message}`); // broken JSON must fail the build
  }
};

function readInputs(): Partial<Record<Category, CategoryInput>> {
  const out: Partial<Record<Category, CategoryInput>> = {};
  for (const cat of CATEGORY_IDS) {
    const raw = readJson<Latest | null>(join(DATA_DIR, cat, 'latest.json'), null);
    if (!raw) continue;
    // A source that is no longer scraped (Snif, 2026-12-06) is dropped until the next scrape rewrites the file.
    const known = new Set<string>(SOURCE_NAMES);
    const latest: Latest = {
      ...raw,
      // Shown names and filter makers (display only), from all of a category's listings before anything splits them.
      listings: withDisplayNames(cat, raw.listings.filter((l) => known.has(l.source)), CATEGORIES[cat].modelKey as (l: Latest['listings'][number]) => string),
      sources: Object.fromEntries(Object.entries(raw.sources).filter(([s]) => known.has(s))) as Latest['sources'],
    };
    out[cat] = {
      latest,
      history: readJson<History>(join(DATA_DIR, cat, 'history.json'), {}),
      imported: readJson<Imported>(join(DATA_DIR, cat, 'history_imported.json'), {}),
      specs: readJson<Record<string, Record<string, unknown>>>(join(DATA_DIR, cat, 'specs.json'), {}), // build time only
    };
  }
  return out;
}

/** The images repo's index (scraper/images.py): photo id → {c: category, s: source, d: date}. */
const IMAGES_INDEX = 'https://teoampatzis.github.io/PioFthina-Images/index.json';

/** A remote JSON file the build reads, tried twice (one slow answer must not change what is published); null = unreachable. */
async function remoteJson<T>(url: string): Promise<T | null> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(10_000) });
      if (r.ok) return (await r.json()) as T;
    } catch {
      // tried again below
    }
  }
  return null;
}

/**
 * On Vercel an unreachable remote file stops the build (audit P4-008): the live site stays as it is and the next data
 * commit builds again, instead of a site without photos or a weaker data check. Elsewhere (a PC, offline) it only
 * falls back as before.
 */
const STRICT_REMOTE = !!(process.env.VERCEL || process.env.STRICT_REMOTE) && process.env.DATA_CHECK !== 'off';

async function imageLookup(): Promise<{ lookup: ImageLookup; count: number }> {
  try {
    const index = await remoteJson<Record<string, { c: string }>>(process.env.IMAGES_INDEX || IMAGES_INDEX);
    if (!index) throw new Error('unreachable');
    // The site's own photo id (images.photoId, = scraper/images.py model_id()), so build and browser can't drift.
    const lookup: ImageLookup = (cat, key) => {
      const id = photoId(cat, key);
      return index[id] ? `${cat}/${id}` : undefined;
    };
    return { lookup, count: Object.keys(index).length };
  } catch {
    if (STRICT_REMOTE) throw new Error('The images index is unreachable: not publishing a site without photos (DATA_CHECK=off publishes anyway).');
    return { lookup: () => undefined, count: 0 }; // no photos (category icons), the build still publishes
  }
}

/** main's alias file (scraper/model_aliases.json, read only): { <cat>: { old key: new key } }; none = no aliases. */
const ALIASES_PATH = join(process.cwd(), 'scraper', 'model_aliases.json');

/**
 * /data/aliases.json: the alias records with both address segments. A current model's slug is its own (the chunks';
 * a non-readable key's slug is not derivable from the key); any other key's is the key's form, which the lookups
 * (slug.slugLookup) match with every spelling of the address.
 */
export function aliasesJson(models: Partial<Record<Category, ModelChunk[]>>, builtAt: string, raw: AliasSource): string {
  const slugs = new Map<string, string>();
  for (const [cat, chunks] of Object.entries(models))
    for (const chunk of chunks) for (const e of Object.values(chunk.models)) slugs.set(`${cat}\0${e.key}`, e.slug);
  const slugOf: SlugOf = (cat, key, which) => {
    if (cat === 'gpu' || cat === 'cpu' || cat === 'ram' || cat === 'psu') return nameSlug(key);
    return (which === 'new' ? slugs.get(`${cat}\0${key}`) : undefined) ?? key.toLowerCase();
  };
  return JSON.stringify(aliasFile(raw, builtAt, slugOf));
}

/** scraper/category_moves.json. A missing or broken file means no moves: it must not stop a data deploy. */
function rawMoves(): unknown {
  try {
    return JSON.parse(readFileSync(join(process.cwd(), 'scraper', 'category_moves.json'), 'utf8'));
  } catch (e) {
    console.warn(`[data] WARNING: no category moves read: ${(e as Error).message}`);
    return {};
  }
}

/** The category moves this build redirects. */
function categoryMoves(raw: unknown, models: Partial<Record<Category, ModelChunk[]>>, aliases: AliasFile['cats']): Record<string, string> {
  try {
    const pages = new Set<string>();
    for (const [cat, chunks] of Object.entries(models))
      for (const chunk of chunks) for (const e of Object.values(chunk.models)) if (e.listings.length) pages.add(`/${cat}/${e.slug}`);
    const moves = activeMoves(raw, pages, renamedAddresses(aliases));
    console.log(`[data] category moves redirected: ${Object.keys(moves).length}`);
    return moves;
  } catch (e) {
    console.warn(`[data] WARNING: no category moves redirected: ${(e as Error).message}`);
    return {};
  }
}

/** Every derived file, by its path under the site root. */
export function derive(
  builtAt: string,
  image?: ImageLookup,
): { files: Record<string, string>; manifest: Manifest; models: Partial<Record<Category, ModelChunk[]>>; moves: Record<string, string> } {
  const inputs = readInputs();
  const moveList = rawMoves();
  let aliasSource = readJson<AliasSource>(ALIASES_PATH, {});
  try {
    const joined = joinMovedHistory(inputs, moveList, (JSON.parse(aliasesJson({}, builtAt, aliasSource)) as AliasFile).cats);
    aliasSource = withJoinedKeys(aliasSource, joined);
    console.log(`[data] moved, renamed or merged products whose older price history was joined: ${joined.length}`);
  } catch (e) {
    console.warn(`[data] WARNING: moved products show no older price history: ${(e as Error).message}`);
  }
  const files: Record<string, string> = {};
  const latest: Partial<Record<Category, Latest>> = {};
  const history: Partial<Record<Category, History>> = {};
  const models: Partial<Record<Category, ModelChunk[]>> = {};
  const rejected: string[] = [];
  let rejectedTotal = 0;
  const conflicted: string[] = [];
  let conflictTotal = 0;
  const suspectReport: Partial<Record<Category, Suspect[]>> = {};
  let suspectTotal = 0;
  let listingTotal = 0;
  for (const cat of CATEGORY_IDS) {
    const input = inputs[cat];
    if (!input) continue;
    const v = validateLatest(cat, input.latest, VALIDATION_MODE);
    if (v.rejections.length) {
      rejectedTotal += v.rejections.length;
      rejected.push(`${cat} ${v.rejections.length}`);
    }
    // Second pass: values one page states against another page, the model's listings or its size class.
    const c = conflicts(cat, v.latest, input.specs ?? {}, VALIDATION_MODE);
    conflictTotal += c.conflicts.length;
    if (c.conflicts.length) conflicted.push(`${cat} ${c.conflicts.length}`);
    const withMakers = withMakerTables(cat, c.latest);
    // A price far from the other listings of its own model is a probable wrong price (design WS1): out of `clean`, so it
    // cannot set a model's cheapest price, its ranking or a builder pick. The product page shows it apart, marked.
    const suspects = suspectListings(withMakers.listings, (l) => (CATEGORIES[cat].modelKey as (x: typeof l) => string)(l), cat !== 'ram' && cat !== 'psu',
      (k, l) => oddAgainstPast(input.history[k], l, builtAt.slice(0, 10)));
    if (suspects.size) suspectReport[cat] = [...suspects.values()];
    suspectTotal += suspects.size;
    listingTotal += withMakers.listings.length;
    const clean = suspects.size ? { ...withMakers, listings: withMakers.listings.filter((l) => !suspects.has(listingKey(l))) } : withMakers;
    // Deals and "lowest" from the full history (design WS2): carried on every listing of the model.
    const key = CATEGORIES[cat].modelKey as (x: (typeof clean.listings)[number]) => string;
    const lows = withMakers.listings.filter((l) => suspects.get(listingKey(l))?.rule === 'low');
    // QA A13: the pages read the history with its newest point set to the price they list.
    const shownHistory = withSuspectLows(withCurrentToday(input.history, clean.listings, key), lows, key);
    const checked = { ...clean, listings: withDeals(clean.listings, key, shownHistory, input.imported, builtAt.slice(0, 10)) };
    latest[cat] = checked;
    history[cat] = input.history;
    const shown = { ...input, latest: checked, history: shownHistory };
    files[`data/${cat}/list.v2.json`] = JSON.stringify(listFile(cat, shown, builtAt, image));
    files[`data/${cat}/detail.json`] = JSON.stringify(detailFile(checked));
    const chunks = modelChunks(cat, { ...shown, suspects: withMakers.listings.filter((l) => suspects.has(listingKey(l))) }, builtAt, image);
    chunks.forEach((chunk, n) => (files[modelChunkPath(cat, n)] = JSON.stringify(packChunk(chunk))));
    models[cat] = chunks;
  }
  console.log(`[data] validation (${VALIDATION_MODE}): ${rejectedTotal ? `${rejectedTotal} value(s) out of range — ${rejected.join(', ')}` : 'none'}`);
  console.log(`[data] conflicts (${VALIDATION_MODE}): ${conflictTotal ? `${conflictTotal} value(s) unknown or corrected — ${conflicted.join(', ')}` : 'none'}`);
  console.log(`[data] suspect prices: ${suspectTotal ? `${suspectTotal} of ${listingTotal} listing(s) marked, out of every lowest price — ${Object.entries(suspectReport).map(([k, v]) => `${k} ${v.length}`).join(', ')}` : 'none'}`);
  if (suspectTotal > listingTotal * 0.005) console.warn(`[data] WARNING: more than 0.5% of listings look mispriced (${suspectTotal}); check data/suspect-prices.json`);
  files['data/suspect-prices.json'] = JSON.stringify({ builtAt, total: suspectTotal, categories: suspectReport });
  const builder = builderFiles(latest, builtAt, image);
  files['data/builder/index.json'] = JSON.stringify(builder.index);
  files['data/builder/auto.json'] = JSON.stringify(builder.auto);
  for (const [slot, file] of Object.entries(builder.slots)) files[`data/builder/${slot}.json`] = JSON.stringify(file);
  for (const [slot, file] of Object.entries(builder.extras)) files[`data/builder/${slot}-extra.json`] = JSON.stringify(file);
  for (const [path, chunk] of Object.entries(compatFiles(latest, builtAt))) files[path] = JSON.stringify(chunk);
  const aliases = JSON.parse(aliasesJson(models, builtAt, aliasSource)) as AliasFile;
  const moves = categoryMoves(moveList, models, aliases.cats);
  files['data/aliases.json'] = JSON.stringify({ ...aliases, moves: productMoves(moves) });
  files['data/search.json'] = JSON.stringify(searchFile(latest, builtAt));
  files['data/search-offers.json'] = JSON.stringify(searchOffersFile(latest, builtAt));
  for (const [cat, f] of Object.entries(searchPhotosFile(latest, builtAt, image))) files[`data/search-photos/${cat}.json`] = JSON.stringify(f);
  // One deal computation for the deals page and the home page (gate G4).
  const deals = dealRows(models, builtAt);
  files['data/deals.json'] = JSON.stringify({ builtAt, rows: deals } satisfies DealsFile);
  files['data/home.json'] = JSON.stringify(homeFile(latest, models, builder.auto, builder.slots, builtAt, deals));
  const m = manifest(latest, builder.slots, builtAt, history);
  files['data/manifest.json'] = JSON.stringify(m);
  return { files, manifest: m, models, moves };
}

async function liveManifest(): Promise<Manifest | null> {
  const base = process.env.DATA_CHECK_BASE || LIVE_SITE;
  const live = await remoteJson<Manifest>(`${base}/data/manifest.json`);
  if (!live && STRICT_REMOTE) throw new Error(`The live manifest (${base}) is unreachable: not publishing with the weaker minimum-count check (DATA_CHECK=off publishes anyway).`);
  return live; // null = offline or first deploy: checkData falls back to minimum counts
}

/**
 * Vite copies public/ whole, raw scraper files included (per category latest.json, offers.json, specs.json,
 * image_urls.json, history.json, history_imported.json, and makers/*: ~170 MB, 2,700 files that nothing fetches:
 * the build derives everything the site reads). Removes from the build output every file under data/ that the
 * build did not generate itself (`keep`: the emitted data/ paths, manifest.json among them), then empty folders.
 * An allow-list of what the build emits, not a list of raw names: a new scraper file stays out without a change
 * here, and a generated file can never be removed. Never touches public/data; returns how many files it removed.
 */
export function pruneRawData(outDir: string, keep: ReadonlySet<string>): number {
  let n = 0;
  const walk = (dir: string, rel: string): void => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const path = `${rel}/${e.name}`;
      if (e.isDirectory()) {
        walk(join(dir, e.name), path);
        if (readdirSync(join(dir, e.name)).length === 0) rmdirSync(join(dir, e.name));
      } else if (!keep.has(path)) {
        rmSync(join(dir, e.name));
        n++;
      }
    }
  };
  const root = join(outDir, 'data');
  if (existsSync(root)) walk(root, 'data');
  return n;
}

const kb = (s: string) => `${(Buffer.byteLength(s) / 1024).toFixed(0)} KB`;

export default function dataFiles(): Plugin {
  let cache: { key: string; files: Record<string, string> } | null = null;
  let outDir = 'dist';
  let building = false;
  let generated = new Set<string>(); // the data/ paths this build emits (generateBundle)
  let chunksOf: [Category, ModelChunk[]][] = []; // for the model pages (closeBundle)
  let moves: Record<string, string> = {}; // for _redirects (closeBundle)
  let devImages: ImageLookup | undefined;
  // Dev: re-derive when any scraper file changed (its modification times are the cache key).
  const devFiles = () => {
    const key = CATEGORY_IDS.map((c) => {
      try {
        return statSync(join(DATA_DIR, c, 'latest.json')).mtimeMs;
      } catch {
        return 0;
      }
    }).join(',');
    if (cache?.key !== key) cache = { key, files: derive(new Date().toISOString(), devImages).files };
    return cache.files;
  };

  return {
    name: 'builddraft-data',
    configResolved(c) {
      outDir = resolve(c.root, c.build.outDir);
      building = c.command === 'build';
    },
    // After the bundle is written (Vite has copied public/ whole): the raw scraper files stay out of dist.
    closeBundle() {
      if (!building || this.meta?.watchMode || generated.size === 0) return; // also called when dev/preview shut down
      console.log(`[data] raw scraper files left out of the build: ${pruneRawData(outDir, generated)} files`);
      // Written here, not emitted: index.html exists only once the bundle is on disk.
      const index = readFileSync(join(outDir, 'index.html'), 'utf8');
      const write = (dir: string, file: string, body: string) => {
        mkdirSync(dirname(join(dir, file)), { recursive: true });
        writeFileSync(join(dir, file), body);
      };
      const pages = staticPages(index, chunksOf);
      for (const [file, html] of Object.entries(pages)) write(outDir, file, html);
      const split = `${outDir}-pages`;
      rmSync(split, { recursive: true, force: true });
      const dirs = new Set([outDir]);
      let count = 0;
      const groupOf = (cat: string) => Object.keys(PAGE_GROUPS).find((g) => (PAGE_GROUPS[g] as string[]).includes(cat));
      for (const [cat, chunks] of chunksOf) {
        const group = groupOf(cat);
        const dir = group ? join(split, group) : outDir;
        if (!dirs.has(dir)) {
          // Each extra Worker answers only /<cat>/*: it needs its own headers and 404 (the app).
          write(dir, '_headers', readFileSync(join(outDir, '_headers'), 'utf8'));
          write(dir, '404.html', index);
          dirs.add(dir);
        }
        // /<cat>/ (trailing slash) is on the extra Worker's route too: with this it redirects to /<cat>.
        if (group) write(dir, `${cat}.html`, pages[`${cat}/index.html`]);
        for (const [file, html] of productPages(index, cat, chunks)) {
          write(dir, file, html);
          count++;
        }
      }
      console.log(`[data] per-address pages: ${Object.keys(pages).length} files, model pages: ${count}`);
      // A moved product's redirect is on the Worker that answers its old address, before that file's wildcard rules.
      for (const dir of dirs) {
        const lines = Object.entries(moves).flatMap(([from, to]) => {
          const group = groupOf(from.split('/')[1]);
          return (group ? join(split, group) : outDir) === dir ? [`${from} ${to} 301\n`] : [];
        });
        if (lines.length > 1_900) this.warn(`${dir}: ${lines.length} redirects; Cloudflare takes 2,000 fixed ones per Worker`);
        const file = join(dir, '_redirects');
        if (lines.length) write(dir, '_redirects', lines.join('') + (existsSync(file) ? readFileSync(file, 'utf8') : ''));
      }
      for (const dir of dirs) {
        const n = (readdirSync(dir, { recursive: true, withFileTypes: true })).filter((d) => d.isFile()).length;
        console.log(`[data] ${relative(process.cwd(), dir)}: ${n} files`);
        // Cloudflare's limit is 20,000: fail while there is still room to move a category (PAGE_GROUPS).
        if (n > 19_000) this.error(`${dir} has ${n} files, over 19,000: move a category in PAGE_GROUPS`);
      }
    },
    async configureServer(server) {
      devImages = (await imageLookup()).lookup;
      server.middlewares.use((req, res, next) => {
        const path = (req.url ?? '').split('?')[0].replace(/^\//, '');
        const body = path.startsWith('data/') ? devFiles()[path] : undefined;
        if (body === undefined) return next();
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(body);
      });
    },
    async generateBundle() {
      const builtAt = new Date().toISOString();
      const images = await imageLookup();
      this.info(`product photos: ${images.count} in the images index`);
      const { files, manifest: next, models, moves: active } = derive(builtAt, images.lookup);
      moves = active;
      // Deliberate overrides for planned data changes (e.g. merging duplicate products): the
      // problems are still listed in the build log, then published anyway.
      const override =
        process.env.DATA_CHECK === 'off'
          ? 'DATA_CHECK=off'
          : process.env.ALLOW_DATA_DROP || (process.env.VERCEL_GIT_COMMIT_MESSAGE ?? '').includes('[allow-data-drop]')
            ? 'commit tagged [allow-data-drop]'
            : null;
      const live = await liveManifest();
      const problems = checkData(next, live, models);
      if (problems.length && override) {
        this.warn(`${override}: publishing despite:\n  - ${problems.join('\n  - ')}`);
      } else if (problems.length) {
        this.error(`Data check failed, not publishing (the live site stays as it is):\n  - ${problems.join('\n  - ')}`);
      } else {
        this.info(live ? 'data check passed against the live manifest' : 'data check passed (no live manifest: minimum counts)');
      }
      for (const [fileName, source] of Object.entries(sitemaps(models, builtAt))) this.emitFile({ type: 'asset', fileName, source });
      generated = new Set(Object.keys(files));
      chunksOf = Object.entries(models).map(([cat, c]) => [cat as Category, c.map((_, n) => unpackChunk(JSON.parse(files[modelChunkPath(cat as Category, n)])))]);
      for (const [fileName, source] of Object.entries(files)) this.emitFile({ type: 'asset', fileName, source });
      const sizes = Object.entries(files)
        .filter(([p]) => !p.endsWith('detail.json') && !p.startsWith('data/compat/') && !p.includes('/model/'))
        .map(([p, s]) => `${p.replace('data/', '')} ${kb(s)}`);
      this.info(`data files: ${sizes.join(', ')}`);
      // Product pages: the largest model chunk of each category (target: 40 KiB gzip at most), from the five
      // largest uncompressed ones (gzipping all 2,304 files would cost build time for a log line).
      const largest = Object.entries(models).map(([cat, chunks]) => {
        const texts = chunks.map((_, n) => files[modelChunkPath(cat, n)]).sort((a, b) => b.length - a.length);
        const gz = Math.max(...texts.slice(0, 5).map((t) => gzipSync(t).length));
        return `${cat} ${(gz / 1024).toFixed(1)} KiB`;
      });
      this.info(`model chunks, largest gzip: ${largest.join(', ')}`);
    },
  };
}
