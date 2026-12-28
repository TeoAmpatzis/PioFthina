import type { BaseListing, DailyLow, Imported } from '../types';
import type { CategoryConfig } from './categories';
import { matchesGroup, type CategoryRules, type ExtraFilter } from './categoryRules';
import { groupModels, saleOf, type AllTimeLow, type Filters, type Model, type SortKey } from './data';
import { shownAmount } from './offers';
import { compileQuery, normText } from './search';
import { recommendedScores } from './ranking';

// The category page's filtering: the defaults, the active count, the multi-select values, the filter pass and the sort.
// Its own module (not data.ts) so the product and compare pages, which read data.ts, do not carry it.

/** Price per TB of a model's cheapest listing, when its category has a capacity. */
export function perTb<L extends BaseListing>(m: Model<L>, cfg: CategoryConfig<L>): number | null {
  const tb = cfg.capacityTb?.(m.cheapest);
  return tb ? m.cheapest.price / tb : null;
}

/** Results per page an address may ask for (`?per=`, older links). */
export const PER_PAGE = [20, 50, 100] as const;
/** 0 = the page decides (V4 R2: 24 cards or 30 rows per numbered page, `pageSize`). */
export const DEFAULT_PER = 0;
/** Models per numbered page: an address's own `per`, else 24 cards (8 rows of 3) or 30 table rows. */
export const pageSize = (per: number, cards: boolean) => per || (cards ? 24 : 30);

/** The defaults; in pick mode the sort is "Price ↑" (step2-plan section 2) and stays in pick mode. */
export function defaultFilters(_groups: string[], pick = false): Filters {
  return {
    query: '',
    // Empty means "all" (design 2026-11-08 WS4): nothing is ticked at first; ticking narrows to what is ticked.
    groups: [],
    sources: [],
    // V4 R2 (owner): every model shows on entry, nothing ticked; workstation/server parts sort last (applyFilters,
    // sortCatalogue). The builder's picker keeps the desktop view: it picks a part for a desktop PC.
    segment: pick ? 'main' : 'all',
    maxPrice: null,
    sort: pick ? 'price-asc' : 'model',
    extra: {},
    saleOnly: false,
    lowOnly: false,
    declared: false,
    ship: false,
    two: false,
    page: 1,
    per: DEFAULT_PER,
    pick,
    view: null,
    compat: true,
  };
}

/**
 * Every filter back to its default ("Clear filters", "Clear all", the empty state): the results per page,
 * pick mode and "Only compatible" stay (a mode, not a filter: it has no chip), and the sort with `keepSort`.
 */
export function clearedFilters(f: Filters, groups: string[], keepSort: boolean): Filters {
  return { ...defaultFilters(groups, f.pick), per: f.per, view: f.view, compat: f.compat, ...(keepSort && { sort: f.sort }) };
}

/** How many filters differ from the defaults (shown on the phone/tablet "Filters" button). */
export function activeFilterCount(f: Filters, groups: string[]): number {
  const d = defaultFilters(groups, f.pick);
  return (
    (f.query.trim() ? 1 : 0) +
    (f.groups.length !== d.groups.length ? 1 : 0) +
    (f.sources.length !== d.sources.length ? 1 : 0) +
    (f.segment !== d.segment ? 1 : 0) +
    (f.maxPrice != null ? 1 : 0) +
    (f.minPrice != null ? 1 : 0) +
    (f.numericMin != null || f.numericMax != null ? 1 : 0) +
    Object.values(f.extra).reduce((n, v) => n + extraValues(v).length, 0) +
    (f.saleOnly ? 1 : 0) +
    (f.lowOnly ? 1 : 0) +
    (f.declared ? 1 : 0) +
    (f.ship ? 1 : 0) +
    (f.two ? 1 : 0)
  );
}

/** The values of one extra filter ("16gb,12gb" → two). */
export const extraValues = (raw: string | undefined): string[] => (raw ? raw.split(',').filter(Boolean) : []);

/**
 * Address values that mean nothing here ("?cap=nonsense") are ignored, value by value: an older link's number (`legacy`),
 * a value some part has, or a choice stays. The same object when every value stays.
 */
export function knownFilters<L extends BaseListing>(f: Filters, cfg: CategoryRules<L>, listings: L[]): Filters {
  let dropped = false;
  const extra: Record<string, string> = {};
  for (const [key, raw] of Object.entries(f.extra)) {
    const x = cfg.extraFilters.find((e) => e.key === key);
    const given = extraValues(raw);
    const values = x?.alias ? given.map((v) => (x.options(listings).some((o) => o.value === v) ? v : x.alias!(v))) : given;
    const kept = values.filter(
      (v) => x && (x.legacy?.(v) != null || (x.matchValue && listings.some((l) => x.matchValue!(l) === v)) || x.options(listings).some((o) => o.value === v)),
    );
    if (kept.length !== values.length || values.some((v, i) => v !== given[i])) dropped = true;
    if (kept.length) extra[key] = kept.join(',');
  }
  return dropped ? { ...f, extra } : f;
}

/**
 * One extra filter's test over its (maybe several) values, built once per filter pass: an exact-match filter looks its
 * value up in a set (cheap on 25k listings), any other tests each value.
 */
export function extraTest<L extends BaseListing>(x: ExtraFilter<L>, raw: string): (l: L) => boolean {
  const values = extraValues(raw);
  if (x.matchValue) {
    const set = new Set(values);
    return (l) => {
      const v = x.matchValue!(l);
      return v != null && set.has(v);
    };
  }
  return (l) => values.some((v) => x.test(l, v));
}

/**
 * All-time lows already worked out by an earlier pass of the same facet count (facets.ts), by model key and
 * cheapest price: `allTimeLow` depends on nothing else (and today's date), so the passes share them.
 */
export type LowMemo = Map<string, AllTimeLow | null>;

/** Each listing's searched text, normalised once (the facet counts run the filters many times). */
const searchTexts = new WeakMap<BaseListing, string>();

/** The models the filters let through, unsorted (what the page sorts, and what the facet counts count). */
export function filterModels<L extends BaseListing>(
  all: L[],
  f: Filters,
  cfg: CategoryRules<L>,
  _history: Record<string, DailyLow[]> = {},
  _imported: Imported = {},
  _lows?: LowMemo,
): Model<L>[] {
  const literal = f.query.trim().toLowerCase();
  const q = literal ? compileQuery(f.query) : null;
  // The text as typed, or else normalised (any word order, "2χ16", Greek maker names): the second only adds results.
  // A corrected name (`label`) is searched with the shops' own.
  const searched = (l: L) => (l.label ? `${cfg.searchText(l)} ${l.label}` : cfg.searchText(l));
  const matches = (l: L) => {
    if (searched(l).toLowerCase().includes(literal)) return true;
    let text = searchTexts.get(l);
    if (text === undefined) searchTexts.set(l, (text = normText(searched(l))));
    return q!(text);
  };
  const tests = cfg.extraFilters
    .filter((x) => f.extra[x.key])
    .map((x) => {
      x.prepare?.(all);
      return extraTest(x, f.extra[x.key]);
    });
  const listings = all.filter(
    (l) =>
      (f.groups.length === 0 || f.groups.some((g) => matchesGroup(cfg, l, g))) &&
      (f.sources.length === 0 || f.sources.includes(l.source)) &&
      (!q || matches(l)) &&
      (!f.declared || (l.drop ?? 0) > 0) &&
      (!f.ship || l.shipping != null) &&
      // Per listing, so a model's price is that of a listing that matches (e.g. the CL30 kit).
      tests.every((t) => t(l)),
  );
  // "Lowest": decided at build time from the full history (src/lib/deals.ts lowestOf) and carried on the model's listings.
  const lowOf = (m: Model<L>): AllTimeLow | null => {
    const since = m.cheapest.lowestSince ?? m.listings.find((l) => l.lowestSince)?.lowestSince;
    return since ? { since } : null;
  };
  const grouped = groupModels(listings, cfg, all).map((m) => ({
    ...m,
    sale: saleOf(m.listings, m.cheapest),
    low: lowOf(m),
  }));
  return grouped.filter(
    (m) =>
      (!cfg.segments || f.segment === 'all' || f.segment === m.segment) &&
      (f.maxPrice == null || shownAmount(m.cheapest) <= f.maxPrice) &&
      (!f.saleOnly || m.sale != null) &&
      (!f.lowOnly || m.low != null) &&
      (!f.two || m.listings.length >= 2),
  );
}

export function applyFilters<L extends BaseListing>(
  all: L[],
  f: Filters,
  cfg: CategoryConfig<L>,
  history: Record<string, DailyLow[]> = {},
  imported: Imported = {},
  /** Without sorting: only the matching models, not their order. */
  opts: { sort?: boolean } = {},
): Model<L>[] {
  const models = filterModels(all, f, cfg, history, imported);
  // "Recommended": popularity, modern platform, sensible price and value for money, weighted per
  // category in src/lib/ranking.ts. Workstation/server models always come after the rest.
  if (opts.sort === false) return models;
  const score = f.sort === 'model' ? recommendedScores(models, cfg.id, cfg.value) : new Map<string, number>();
  const cmp: Record<SortKey, (a: Model<L>, b: Model<L>) => number> = {
    'price-asc': (a, b) => shownAmount(a.cheapest) - shownAmount(b.cheapest),
    'price-desc': (a, b) => shownAmount(b.cheapest) - shownAmount(a.cheapest),
    offers: (a, b) => b.listings.length - a.listings.length,
    discount: (a, b) => (b.sale?.pct ?? 0) - (a.sale?.pct ?? 0) || a.cheapest.price - b.cheapest.price,
    // Models without a capacity last; equal €/TB: the cheaper drive first.
    'per-tb': (a, b) => (perTb(a, cfg) ?? Infinity) - (perTb(b, cfg) ?? Infinity) || a.cheapest.price - b.cheapest.price,
    value: (a, b) => (cfg.value?.(b) ?? -Infinity) - (cfg.value?.(a) ?? -Infinity) || a.cheapest.price - b.cheapest.price,
    model: (a, b) =>
      Number(a.pro) - Number(b.pro) ||
      (score.get(b.key) ?? 0) - (score.get(a.key) ?? 0) ||
      cfg.tierScore(b) - cfg.tierScore(a) ||
      a.key.localeCompare(b.key),
  };
  return models.sort(cmp[f.sort]);
}
