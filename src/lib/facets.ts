// Faceted counts: for every filter option, how many source products the page would show if it were picked,
// given all the *other* active filters (the option's own group is left out, as shops usually do).
// One filter pass per group (not per option), then the options are counted on its result. Family history stays
// family-scoped. Since step 4 task 3 the page asks the facet worker for these listing counts
// (facets.worker.ts → createFacetHandler, through facetsClient.ts) after its first paint; the main thread runs
// the same passes in idle slices only when no worker can.

import type { BaseListing, Category, DailyLow, Imported, ListFile, SourceName } from '../types';
import type { CategoryRules, ExtraFilter } from './categoryRules';
import { listUrl } from './columns';
import { matchesGroup, rulesOf } from './categoryRules';
import { decodeList, type CategoryData, type Filters, type Segment } from './data';
import { defaultFilters } from './filtering';
import { SOURCE_NAMES } from './sources';
import { filterCatalogue } from './catalogueFilters';
import { encodeOfferChoice } from './productSelection';

export interface FacetCounts {
  groups: Record<string, number>;
  sources: Record<SourceName, number>;
  segment: Record<Segment, number>;
  sale: number;
  low: number;
  /** V4: «Δηλωμένη από το κατάστημα», «Ξέρουμε τα μεταφορικά», «Μόνο με 2+ τιμές». */
  declared?: number;
  ship?: number;
  two?: number;
  /** extra filter key → option value → count */
  extra: Record<string, Record<string, number>>;
}

/**
 * The counts as separate passes (one filter run each) that fill `counts`: run them all at once (facetCounts) or one
 * per idle task (the main-thread fallback). The order of the passes doesn't matter.
 */
export function facetPasses<L extends BaseListing>(
  all: L[],
  f: Filters,
  cfg: CategoryRules<L>,
  history: Record<string, DailyLow[]>,
  imported: Imported,
  /** Options of each extra filter (as shown in the sidebar). */
  options: Record<string, { value: string }[]>,
): { counts: FacetCounts; passes: (() => void)[] } {
  const d = defaultFilters(cfg.groups);
  const run = (without: Partial<Filters>) => filterCatalogue(all, { ...f, ...without }, cfg, history, imported);
  // Each option counts individual qualifying source products, never a sibling's price or specifications. An exact-match
  // filter buckets each product once (matchValue) instead of testing every option (a GPU chip list has ~100).
  // The counts say distinct models (familyKey), as «x από N μοντέλα» does: a model with three offers counts once.
  const models = (ps: ReturnType<typeof run>) => new Set(ps.map((p) => p.familyKey)).size;
  const countOptions = (products: ReturnType<typeof run>, x: ExtraFilter<L>, opts: { value: string }[]) => {
    x.prepare?.(all);
    if (x.matchValue) {
      const seen: Record<string, Set<string>> = Object.fromEntries(opts.map((o) => [o.value, new Set<string>()]));
      for (const p of products) {
        const v = x.matchValue(p.listing);
        if (v != null && v in seen) seen[v].add(p.familyKey);
      }
      return Object.fromEntries(Object.entries(seen).map(([k, set]) => [k, set.size]));
    }
    return Object.fromEntries(opts.map((o) => [o.value, models(products.filter((p) => x.test(p.listing, o.value)))]));
  };

  const counts: FacetCounts = {
    groups: {},
    sources: {} as Record<SourceName, number>,
    segment: {},
    sale: 0,
    low: 0,
    extra: {},
  };
  const passes = [
    () => {
      const ps = run({ groups: d.groups });
      counts.groups = Object.fromEntries(cfg.groups.map((g) => [g, models(ps.filter((m) => matchesGroup(cfg, m.listing, g)))]));
    },
    () => {
      const ps = run({ sources: d.sources });
      counts.sources = Object.fromEntries(SOURCE_NAMES.map((s) => [s, models(ps.filter((p) => p.listing.source === s))])) as Record<SourceName, number>;
    },
    () => {
      const ps = run({ segment: 'all' });
      const segment: Record<Segment, number> = {
        main: 0,
        pro: 0,
        all: models(ps),
      };
      for (const s of cfg.segments?.middle ?? []) segment[s.value] = 0;
      for (const [, m] of new Map(ps.map((p) => [p.familyKey, p]))) segment[m.family.segment] = (segment[m.family.segment] ?? 0) + 1;
      counts.segment = segment;
    },
    () => {
      counts.sale = models(run({ saleOnly: true }));
    },
    () => {
      counts.low = models(run({ lowOnly: true }));
    },
    () => {
      counts.declared = models(run({ declared: true }));
    },
    () => {
      counts.ship = models(run({ ship: true }));
    },
    () => {
      counts.two = models(run({ two: true }));
    },
    // Hidden filters (quick chips' models, older links' series) have no sidebar list to count.
    ...cfg.extraFilters.filter((x) => !x.hidden).map((x) => () => {
      counts.extra[x.key] = countOptions(run({ extra: { ...f.extra, [x.key]: '' } }), x, options[x.key] ?? []);
    }),
  ];
  return { counts, passes };
}

export function facetCounts<L extends BaseListing>(
  all: L[],
  f: Filters,
  cfg: CategoryRules<L>,
  history: Record<string, DailyLow[]>,
  imported: Imported,
  /** Options of each extra filter (as shown in the sidebar). */
  options: Record<string, { value: string }[]>,
): FacetCounts {
  const { counts, passes } = facetPasses(all, f, cfg, history, imported, options);
  for (const p of passes) p();
  return counts;
}

/** The extra filters' options, as the page computes them (on every listing of the category). */
export const optionsOf = <L extends BaseListing>(cfg: CategoryRules<L>, listings: L[]) =>
  Object.fromEntries(cfg.extraFilters.map((x) => [x.key, x.options(listings)]));

/** The listings the page counts: pick mode removes the ones "Only compatible" hides by qualified source/id. */
export function shownListings<L extends BaseListing>(all: L[], hidden: string[] | null): L[] {
  if (!hidden) return all;
  const out = new Set(hidden);
  return all.filter((l) => !out.has(encodeOfferChoice(l)));
}

// ---- the worker's protocol ------------------------------------------------------------------------------------

export interface FacetRequest {
  /** Increasing per page session; an answer to an older request than the newest of its category is dropped. */
  id: number;
  cat: Category;
  /** The page's list file (`builtAt`): counts from another build would not match the page's rows. */
  version: string;
  /** Where the page's list came from (data.listUrlOf); absent: the `version`'s URL. */
  url?: string;
  filters: Filters;
  /** Pick mode: qualified keys of listings "Only compatible" hides; null = count every listing. */
  hidden: string[] | null;
}

export type FacetAnswer =
  | { id: number; ok: true; counts: FacetCounts }
  /** `mismatch`: the worker's list file is of another build than the page's (it re-fetches on the next request). */
  | { id: number; ok: false; error: string; mismatch?: true };

interface Loaded {
  data: CategoryData;
  options: Record<string, { value: string }[]>;
}

/**
 * The worker's handler (pure: `load` fetches the list file in the worker, reads a fixture in the tests). Each
 * category's list file is loaded and decoded once (decodeList, as the page does); a failed load is forgotten, so
 * the next request tries again. A file of another build than the request's is an error answer (`mismatch`; the page
 * counts) and is forgotten too, so the next request fetches it again (the HTTP cache may have had an older copy).
 * `current` (the worker: is it still its category's newest request?) skips requests replaced while the file loaded.
 */
export function createFacetHandler(
  load: (cat: Category, url: string) => Promise<ListFile>,
  current: (req: FacetRequest) => boolean = () => true,
): (req: FacetRequest) => Promise<FacetAnswer> {
  const cache = new Map<Category, Promise<Loaded>>();
  const loaded = (cat: Category, url: string) => {
    let p = cache.get(cat);
    if (!p) {
      p = load(cat, url).then((file) => {
        const data = decodeList(file);
        return { data, options: optionsOf(rulesOf(cat), data.latest.listings) };
      });
      p.catch(() => cache.delete(cat));
      cache.set(cat, p);
    }
    return p;
  };
  return async (req) => {
    try {
      const { data, options } = await loaded(req.cat, req.url ?? listUrl(req.cat, req.version));
      if (!current(req)) return { id: req.id, ok: false, error: 'superseded' };
      if (data.builtAt !== req.version) {
        cache.delete(req.cat);
        return {
          id: req.id,
          ok: false,
          error: `list file ${data.builtAt}, page ${req.version}`,
          mismatch: true,
        };
      }
      const listings = shownListings(data.latest.listings, req.hidden);
      return {
        id: req.id,
        ok: true,
        counts: facetCounts(listings, req.filters, rulesOf(req.cat), data.history, data.imported, options),
      };
    } catch (e) {
      return {
        id: req.id,
        ok: false,
        error: e instanceof Error ? e.message : String(e),
      };
    }
  };
}
