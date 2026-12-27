// The build's /data/manifest.json (src/lib/derive.ts manifest): fetched once per visit, shared by the shell (counts,
// sources' update times, the search index's version) and the product pages (the build's `builtAt`). Kept apart from
// the shell so build code (derive.ts → modelData.ts) can import its users without React.
import type { Category, Manifest, SourceName } from '../types';
import { SOURCE_NAMES } from './sources';

let manifestPromise: Promise<Manifest> | null = null;
/** The build's manifest.json, fetched once (a failure is forgotten, so the next call retries). */
export function loadManifest(fresh = false): Promise<Manifest> {
  if (fresh || !manifestPromise) {
    manifestPromise = fetch('/data/manifest.json', { cache: 'no-cache' }).then((r) => {
      if (!r.ok) throw new Error(`/data/manifest.json: HTTP ${r.status}`);
      return r.json() as Promise<Manifest>;
    });
    manifestPromise.catch(() => (manifestPromise = null));
  }
  return manifestPromise;
}

/**
 * A data file of the manifest's build (`?v=<builtAt>`, as the model chunks). A file of another build: the manifest is
 * read again and the file once more; still different, it is shown (a list or home file is consistent in itself).
 * Without a manifest, the plain URL: these files never needed it. `preloaded`: the page already asked for the plain
 * URL (index.html, /monitor), so that file is used when it is of this build, and no second one is downloaded.
 */
export async function loadVersioned<T extends { builtAt: string }>(url: (builtAt?: string) => string, get: (url: string) => Promise<T>, preloaded = false): Promise<T> {
  const builtAt = (fresh = false) => loadManifest(fresh).then((m) => m.builtAt, () => undefined);
  const plain = preloaded ? get(url()).catch(() => null) : null;
  const v = await builtAt();
  let file = plain && (await plain);
  if (!file || (v && file.builtAt !== v)) file = await get(url(v));
  if (!v || file.builtAt === v) return file;
  const next = await builtAt(true);
  return next && next !== v ? get(url(next)).catch(() => file) : file;
}

/** What the freshness rule reads: `Manifest` fits, and so does `{ cats: latest }` (build code, whose sources also carry a `count`). */
interface SourceTimes {
  cats: Partial<Record<Category, { sources?: Partial<Record<SourceName, { updatedAt: string | null; count?: number }>> }>>;
}

/**
 * THE freshness rule (hero, footer, deals page, builder's shop links): a source's age is its OLDEST read across the
 * categories (or in `cat`), because a stale or failed read keeps its old prices and the page must not look fresher.
 * A source with no time, or with no listings (count 0), is ignored.
 */
export function sourceUpdatedAt(m: SourceTimes, source: SourceName, cat?: Category): string | null {
  const times = (cat ? [m.cats[cat]] : Object.values(m.cats)).flatMap((c) => {
    const s = c?.sources?.[source];
    return s?.updatedAt && s.count !== 0 ? [s.updatedAt] : [];
  });
  return times.sort()[0] ?? null;
}

/** The oldest source's time (the same rule over every source): «updated N ago» on the home page and the deals page. */
export function oldestUpdatedAt(m: SourceTimes): string | null {
  return SOURCE_NAMES.flatMap((s) => sourceUpdatedAt(m, s) ?? []).sort()[0] ?? null;
}
