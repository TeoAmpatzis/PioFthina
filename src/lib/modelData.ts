// Product pages' data (v2 step 4): the build writes each category's models into 256 files,
// data/<cat>/model/000.json … 255.json (src/lib/derive.ts modelChunks), keyed by the lookup form of the model's
// address slug (src/lib/slug.ts slugLookup of modelSlug: every spelling and letter case of a model shares it). The
// file of an address is a hash of that form, so a page needs only its address to find its data: no list file and
// no slug index.
import type { Category, HistoryPoint, ModelChunk, ModelEntry } from '../types';
import { fnv1a } from './compatChunks';
import { loadAliases } from './aliases';
import { loadManifest } from './manifest';
import { slugLookup } from './slug';
import { requireBuild } from './builderIndex';

export const MODEL_CHUNKS = 256;

/**
 * The chunk of a model's slug in its lookup form (slug.slugLookup): FNV-1a (the compat chunks' hash,
 * compatChunks.fnv1a) mod 256.
 */
export const modelChunkOf = (slug: string): number => fnv1a(slug) % MODEL_CHUNKS;

/** Three-digit file names: data/gpu/model/000.json … 255.json. */
export const modelChunkPath = (cat: Category | string, n: number) => `data/${cat}/model/${String(n).padStart(3, '0')}.json`;

// In the files a day like the one before it (same price, shop and marks) is not repeated: `n` = how many days from `d`.
// Stored day by day, a chunk grew daily until it broke its 40 KiB gzip budget.
type Run = HistoryPoint & { n?: number };
const dayAfter = (d: string, days: number) => new Date(Date.parse(`${d}T00:00:00Z`) + days * 864e5).toISOString().slice(0, 10);

function packHistory(points: HistoryPoint[]): Run[] {
  const runs: Run[] = [];
  for (const p of points) {
    const r = runs[runs.length - 1];
    if (r && p.d === dayAfter(r.d, r.n ?? 1) && JSON.stringify({ ...r, n: undefined }) === JSON.stringify({ ...p, d: r.d })) r.n = (r.n ?? 1) + 1;
    else runs.push({ ...p });
  }
  return runs;
}

const unpackHistory = (runs: Run[]): HistoryPoint[] =>
  runs.flatMap(({ n = 1, ...p }) => Array.from({ length: n }, (_, i) => (i ? { ...p, d: dayAfter(p.d, i) } : p)));

const withHistory = (chunk: ModelChunk, f: (h: HistoryPoint[]) => HistoryPoint[]): ModelChunk => ({
  ...chunk,
  models: Object.fromEntries(Object.entries(chunk.models).map(([k, e]) => [k, e.history ? { ...e, history: f(e.history) } : e])),
});

/** A chunk as its file stores it, and back (a chunk that was never packed comes back as it is). */
export const packChunk = (chunk: ModelChunk) => withHistory(chunk, packHistory);
export const unpackChunk = (chunk: ModelChunk) => withHistory(chunk, unpackHistory);

const loadChunk = (() => {
  const cache = new Map<string, Promise<ModelChunk>>();
  return (url: string): Promise<ModelChunk> => {
    let p = cache.get(url);
    if (!p) {
      const once = (): Promise<ModelChunk> =>
        fetch(url).then((r) => {
          if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
          return r.json().then(unpackChunk);
        });
      // One retry after half a second: a phone's connection drops a request now and then.
      p = once().catch(() => new Promise((go) => setTimeout(go, 500)).then(once));
      p.catch(() => cache.delete(url)); // forgotten, so the next call retries
      cache.set(url, p);
    }
    return p;
  };
})();

/**
 * A model's product-page data, or null when its chunk has no such slug (delisted since the build, or never a
 * model). Requested with the build's `builtAt` as `?v=` (the manifest's: every file of a build carries the same
 * one, list files included), like detail/history (data.ts loadDetails), so a deploy in between can't mix two
 * builds; each chunk is fetched once per build.
 */
export async function loadModel(cat: Category, slug: string, expectedBuiltAt?: string): Promise<ModelEntry | null> {
  return (await loadModelWithSources(cat, slug, expectedBuiltAt))?.entry ?? null;
}

/**
 * loadModel plus its chunk's `sources` (each source's last update: the product page's "checked" column) and the
 * build's data date (the manifest's `builtAt`, the same in every file of a build: what "Add to build" saves with the
 * part's fields, as pick mode saves its list's).
 */
async function loadModelWithSources(
  cat: Category,
  slug: string,
  expectedBuiltAt?: string,
): Promise<{ entry: ModelEntry; sources: ModelChunk['sources']; builtAt: string } | null> {
  const builtAt = expectedBuiltAt ?? (await loadManifest()).builtAt;
  const k = slugLookup(cat, slug);
  const file = await loadChunk(`/${modelChunkPath(cat, modelChunkOf(k))}?v=${builtAt}`);
  // A deploy since the manifest was read: read it again and retry once (a caller with its own build must not mix two).
  if (!expectedBuiltAt && file.builtAt !== builtAt) return loadModelWithSources(cat, slug, (await loadManifest(true)).builtAt);
  const chunk = requireBuild(file, builtAt);
  return has(chunk.models, k) ? { entry: chunk.models[k], sources: chunk.sources, builtAt } : null;
}

const has = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k);

export type ModelResolution =
  | { kind: 'ok'; entry: ModelEntry; sources: ModelChunk['sources']; builtAt: string }
  | { kind: 'moved'; slug: string; cat?: Category } // `cat`: a move (category_moves.json), mostly to another category
  | { kind: 'gone' };

/**
 * What an address /<cat>/<slug> shows: the slug's chunk is fetched and the entry looked up: `ok` (with the chunk's
 * per-source update times) at the canonical address, `moved` to it from another spelling or letter case of the model
 * (task 13), or, when the model is not there, `moved` to its new address when /data/aliases.json (main's alias file,
 * loaded only now: src/lib/aliases.ts) renamed it, else `gone` (delisted since the build, or never a model: the
 * chunks can't tell the two apart). A table of old slug -> new slug passed as `aliases` is used instead of the file,
 * and an aliased old slug (in any spelling) is then `moved` first, with no request.
 */
export async function resolveModel(cat: Category, slug: string, aliases?: Record<string, string>): Promise<ModelResolution> {
  const k = slugLookup(cat, slug);
  const movedTo = (table: Record<string, string>): ModelResolution | null => {
    const old = has(table, slug) ? slug : Object.keys(table).find((o) => slugLookup(cat, o) === k);
    return old === undefined ? null : { kind: 'moved', slug: table[old] };
  };
  if (aliases) {
    const m = movedTo(aliases);
    if (m) return m;
  }
  const found = await loadModelWithSources(cat, slug);
  if (found) return found.entry.slug === slug ? { kind: 'ok', ...found } : { kind: 'moved', slug: found.entry.slug };
  if (aliases) return { kind: 'gone' };
  try {
    const { builtAt } = await loadManifest();
    const { slugs, moves = {} } = await loadAliases(builtAt);
    const from = Object.keys(moves).find((a) => a.startsWith(`/${cat}/`) && slugLookup(cat, a.slice(cat.length + 2)) === k);
    if (from) {
      const [, newCat, newSlug] = moves[from].split('/');
      return { kind: 'moved', cat: newCat as Category, slug: newSlug };
    }
    return movedTo(slugs[cat] ?? {}) ?? { kind: 'gone' };
  } catch {
    return { kind: 'gone' }; // the alias file did not load: as before aliases existed
  }
}

/** A saved product (My list, compare) of one build, with the category it is in now: loadModel, else where its old address leads. */
export async function loadSaved(ref: { cat: Category; slug: string }, builtAt: string): Promise<{ cat: Category; entry: ModelEntry | null }> {
  const entry = await loadModel(ref.cat, ref.slug, builtAt);
  const moved = entry ? null : await resolveModel(ref.cat, ref.slug);
  if (moved?.kind !== 'moved') return { cat: ref.cat, entry };
  const cat = moved.cat ?? ref.cat;
  return { cat, entry: await loadModel(cat, moved.slug, builtAt) };
}

/**
 * The page's guard against alias loops (validated tables have none, but a bad table must not hang the page):
 * a `moved` to the same slug, or to a slug already left during this redirect chain, is `gone`. `visited` is the
 * page's set of slugs left in the current chain; it is emptied when the chain ends.
 */
export function guardMoved(res: ModelResolution, slug: string, visited: Set<string>): ModelResolution {
  // The end of a move is a page that exists (staticPages.activeMoves), also under the same slug: no loop.
  if (res.kind !== 'moved' || res.cat) {
    visited.clear();
    return res;
  }
  if (res.slug === slug || visited.has(res.slug)) {
    visited.clear();
    return { kind: 'gone' };
  }
  visited.add(slug);
  return res;
}

/** The expanded row's chart: the model's full history points (the same ones the category history.json held). */
export const chartHistory = (entry: ModelEntry | null): HistoryPoint[] | undefined => entry?.history;
