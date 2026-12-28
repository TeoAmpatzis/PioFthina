import type {
  BaseListing,
  Category,
  DailyLow,
  DetailFile,
  Imported,
  Latest,
  ListFile,
  SourceName,
  Trend,
} from '../types';
import type { CategoryRules } from './categoryRules';
import { DEAL_THRESHOLD, LOWEST_MIN_DAYS, ownSince } from './deals';
import { trustedImportedLow, untrustedPoints } from './dips';
import { assertListFormat, decodeHist, decodePhotos, fromColumns, listUrl } from './columns';
import { loadVersioned } from './manifest';

// The site reads files derived at build time (src/lib/derive.ts); browsers cache them for a few
// minutes (vercel.json), so switching tabs back and forth or reopening the site doesn't refetch.

export interface CategoryData<L extends BaseListing = BaseListing> {
  latest: Latest<L>;
  /** The few daily lows per model that the badges and the week change need (see derive.reduceHistory). */
  history: Record<string, DailyLow[]>;
  imported: Imported; // Skroutz history import: all-time lows
  builtAt: string;
  /** Keys of the models that have a stored photo; see src/lib/images.ts productImage. */
  photos: Set<string>;
  /** The category's last 30 days (src/lib/trend.ts); absent in an older list file. */
  trend?: Trend;
}

/** Shop links, loaded when a product is first opened (the chart's history comes from the model chunks). */
export interface CategoryDetails {
  urls: DetailFile;
}

const getOnce = <T>(url: string): Promise<T> =>
  fetch(url).then((r) => {
    if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
    return r.json() as Promise<T>;
  });

/** One retry after half a second: a phone's connection drops a request now and then (a cold Safari did once). */
const getJson = <T>(url: string): Promise<T> => getOnce<T>(url).catch(() => new Promise((go) => setTimeout(go, 500)).then(() => getOnce<T>(url)));

/** A promise per key that is forgotten if it fails, so the next call retries. */
function memo<K, V>(load: (k: K) => Promise<V>): (k: K) => Promise<V> {
  const cache = new Map<K, Promise<V>>();
  return (k) => {
    let p = cache.get(k);
    if (!p) {
      p = load(k);
      p.catch(() => cache.delete(k));
      cache.set(k, p);
    }
    return p;
  };
}

/**
 * The cached best total (scraper/shipping.py) is the cheapest offer with stated shipping on the product
 * page, which can be another offer than the one whose price the listing shows. Keep it only when that
 * offer's own price is within 2% of the listing's price; otherwise the total is unknown.
 */
const SAME_OFFER = 0.02;
export function ownTotal<L extends BaseListing>(l: L): L {
  if (l.total == null || Math.abs(l.total - (l.shipping ?? 0) - l.price) <= SAME_OFFER * l.price) return l;
  return { ...l, shipping: null, total: null, merchant: null };
}

/** A list file as the page uses it; the facet worker decodes its own copy with this too (no second decoder). */
export function decodeList(f: ListFile): CategoryData {
  assertListFormat(f);
  return {
    latest: { updatedAt: f.updatedAt, sources: f.sources, listings: fromColumns<BaseListing>(f).map(ownTotal) },
    history: decodeHist(f),
    imported: f.imported,
    builtAt: f.builtAt,
    photos: decodePhotos(f),
    trend: f.trend,
  };
}

const listUrls = new Map<Category, string>();
/** The URL a category's loaded list came from: the facet worker asks for the same one, so the HTTP cache answers. */
export const listUrlOf = (cat: Category) => listUrls.get(cat);

const loadList = memo((cat: Category): Promise<CategoryData> => {
  const get = (url: string) => getJson<ListFile>(url).then((file) => (listUrls.set(cat, url), file));
  const preloaded = typeof document !== 'undefined' && !!document.querySelector(`link[rel="preload"][href="${listUrl(cat)}"]`);
  return loadVersioned((v) => listUrl(cat, v), get, preloaded).then(decodeList);
});

export const loadData = <L extends BaseListing>(cat: Category) => loadList(cat) as Promise<CategoryData<L>>;

/** Same build as the list (`?v=`), so a deploy in between can't mix files of two scrapes. */
export const loadDetails = memo(
  (cat: Category): Promise<CategoryDetails> =>
    loadList(cat).then(({ builtAt }) =>
      getJson<DetailFile>(`/data/${cat}/detail.json?v=${builtAt}`).then((urls) => ({ urls })),
    ),
);

/**
 * Start loading a category page's data before it is opened (tab hover/focus/touch), so the switch is instant. The
 * builder's own files: src/lib/builderFiles.ts (App.prefetchPath).
 */
export function prefetch(page: string) {
  if (/^(gpu|cpu|mobo|ram|storage|psu|case|fan|cooler)$/.test(page)) void loadList(page as Category).catch(() => {});
}

export interface Model<L extends BaseListing> {
  key: string;
  chip: string;
  group: string; // brand (GPU/CPU) or memory type (RAM); drives the pill filter and dot colour
  pro: boolean; // workstation GPU / server-HEDT CPU / laptop-server RAM / server drive
  segment: Segment; // 'main' | 'pro', or a category's own middle option (storage: 'nas')
  listings: L[]; // sorted by price ascending
  cheapest: L;
  maxPrice: number;
  /** Listing with the lowest known price + shipping, if any has one. */
  bestTotal: L | null;
  /** On sale according to the site selling it (set by applyFilters). */
  sale?: Sale | null;
  /** At its lowest price in all the history we have (set by applyFilters). */
  low?: AllTimeLow | null;
  /** Recommended score over the whole category segment, not the filtered set (set by filterCatalogue): filters never reorder two models. */
  score?: number;
}

/** A deal decided from our own price history (src/lib/deals.ts), not from a shop's label. */
export interface Sale {
  pct: number; // e.g. 12 for −12% against the model's 30-day typical price
  source: SourceName; // the shop with the cheapest offer
  reference?: number; // that typical price
}

/** The model's Confirmed deal. A drop only one offer gives (`dealAlone`) is not one: see `aloneOf`. */
export function saleOf<L extends BaseListing>(_ls: L[], cheapest: L): Sale | null {
  return cheapest.dealAlone ? null : dropOf(cheapest);
}

/** A drop against our history that no second offer backs: shown with its own words, never as Confirmed. */
export function aloneOf(cheapest: BaseListing): Sale | null {
  return cheapest.dealAlone ? dropOf(cheapest) : null;
}

/** The build marks every listing of a model at a deal (`dealPct`); the cheapest one carries the answer. */
function dropOf(cheapest: BaseListing): Sale | null {
  const ref = cheapest.dealRef;
  if (!cheapest.dealPct || ref == null || ref <= 0) return null;
  // The listing's own price against the model's typical price: a dearer offer of a model at a deal is not a deal.
  // Same comparison as dealOf: testing the rounded percent against 0.07 * 100 (7.000000000000001) hid every 7% deal.
  if (cheapest.price > ref * (1 - DEAL_THRESHOLD)) return null;
  return { pct: Math.round((1 - cheapest.price / ref) * 100), source: cheapest.source, reference: ref };
}

export interface AllTimeLow {
  since: string; // first day of the history it is compared with (YYYY-MM-DD)
}

/** Needs this much history before "lowest ever" means something (one number for both rules: deals.ts). */
export const LOW_MIN_DAYS = LOWEST_MIN_DAYS;

/**
 * Today's price is at (or under) every earlier daily low: our own history plus the lowest price in
 * Skroutz's whole history for that model (`imported[key].low`, ~2 years).
 */
export function allTimeLow(
  points: DailyLow[] | undefined,
  imp: Imported[string] | undefined,
  price: number,
): AllTimeLow | null {
  const base = lowBase(points, imp, false);
  return base && price <= base.price + 0.005 ? { since: base.since } : null;
}

/**
 * The lowest price in all the history we have, for marking on the product page's chart: the same sources and
 * rules as `allTimeLow` (dips ignored, the imported Skroutz low included, 60 days needed), but today's own point
 * counts too: the page marks where the low is, the category page asks whether today is at it.
 */
export function historyLow(points: LowPoint[] | undefined, imp: Imported[string] | undefined): HistoryLow | null {
  return lowBase(points, imp, true);
}

/**
 * `date`: the day of the low when it is one of the daily points (null when it is Skroutz's imported all-time low: the
 * import stores no date for it). `source`: 'own' (a point we scraped, the 5 shops) or 'skroutz' (only Skroutz's own
 * history: its imported all-time low, strictly lower than every point, or an imported "i": 1 daily point, with its day).
 * On a tie between points, a scraped one wins.
 */
export interface HistoryLow {
  price: number;
  since: string;
  /** First day we scraped the model ourselves ("from our N shops since"); `since` may be Skroutz's import start. */
  ownSince: string | null;
  date: string | null;
  source: 'own' | 'skroutz';
}

/** A daily low, with the history.json marks when it has them (`i`: imported from Skroutz; `g`: import glitch). */
type LowPoint = DailyLow & { i?: 1; g?: 1 };

function lowBase(
  points: LowPoint[] | undefined,
  imp: Imported[string] | undefined,
  includeToday: boolean,
): HistoryLow | null {
  const today = new Date().toISOString().slice(0, 10);
  // C6: the build already removed dips from the reduced history; this re-check is conservative (sparse
  // points mean fewer than 7 neighbours, so nothing is flagged), not exactly idempotent. Full history: exact.
  // Task 7b: import glitches are gone from the reduced history and marked g: 1 in a model chunk's full history.
  const dips = untrustedPoints(points ?? []);
  const past = (points ?? []).filter((p) => (includeToday || p.d < today) && !dips.has(p));
  const importedLow = trustedImportedLow(imp, points ?? [], dips);
  const firstDays = [past[0]?.d, importedLow?.since].filter((d): d is string => !!d).sort();
  const since = firstDays[0];
  if (!since || Date.now() - new Date(since).getTime() < LOW_MIN_DAYS * 864e5) return null;
  const ownLow = past.reduce<LowPoint | null>((m, p) => (!m || p.min < m.min || (p.min === m.min && m.i === 1 && p.i !== 1) ? p : m), null);
  const impLow = importedLow?.low;
  const ownFirst = ownSince(points);
  if (impLow != null && (!ownLow || impLow < ownLow.min)) return { price: impLow, since, ownSince: ownFirst, date: null, source: 'skroutz' };
  // The owner (18/10): a low that is an imported Skroutz day is said to be Skroutz's, not "from our 5 shops".
  return ownLow ? { price: ownLow.min, since, ownSince: ownFirst, date: ownLow.d, source: ownLow.i === 1 ? 'skroutz' : 'own' } : null;
}

/**
 * Listing with the lowest known price + shipping, or null when a listing whose shipping isn't known
 * yet is cheaper than that total before shipping (it could well be the real best deal).
 */
function bestTotal<L extends BaseListing>(ls: L[]): L | null {
  const best = ls.reduce<L | null>((b, l) => (l.total != null && (b == null || l.total < b.total!) ? l : b), null);
  return best && !ls.some((l) => l.total == null && l.price < best.total!) ? best : null;
}

/**
 * `listings` are grouped into models; `all` (the unfiltered list) decides which names need their
 * variant (GPU: VRAM) so "RX 9060 XT 8GB" and "RX 9060 XT 16GB" read differently whatever the filters.
 */
export function groupModels<L extends BaseListing>(listings: L[], cfg: CategoryRules<L>, all: L[] = listings): Model<L>[] {
  const several = new Set<string>();
  if (cfg.variant) {
    const seen = new Map<string, string>();
    for (const l of all) {
      const v = cfg.variant(l);
      const prev = seen.get(l.chip);
      if (prev === undefined) seen.set(l.chip, v);
      else if (prev !== v) several.add(l.chip);
    }
  }
  const map = new Map<string, L[]>();
  for (const l of listings) {
    const k = cfg.modelKey(l);
    const arr = map.get(k);
    if (arr) arr.push(l);
    else map.set(k, [l]);
  }
  return [...map.entries()].map(([key, ls]) => {
    ls.sort((a, b) => a.price - b.price);
    const first = ls[0];
    const pro = cfg.isPro(first);
    return {
      key,
      chip: several.has(first.chip) ? `${first.label ?? first.chip} ${cfg.variant!(first)}` : (first.label ?? first.chip),
      group: cfg.group(first),
      pro,
      segment: cfg.segmentOf?.(first) ?? (pro ? 'pro' : 'main'),
      listings: ls,
      cheapest: first,
      maxPrice: ls[ls.length - 1].price,
      bestTotal: bestTotal(ls),
    };
  });
}

/** Most frequent non-null value, e.g. a CPU model's socket across its listings. */
export function mostCommon<T>(values: (T | null | undefined)[]): T | null {
  const counts = new Map<T, number>();
  for (const v of values) if (v != null) counts.set(v, (counts.get(v) ?? 0) + 1);
  let best: T | null = null;
  let n = 0;
  for (const [v, c] of counts) if (c > n) [best, n] = [v, c];
  return best;
}

/** 'per-tb': price per terabyte, for categories with `capacityTb` (storage). 'value': the category's `value` score (V4 «Αξία για τα λεφτά»). */
export type SortKey = 'price-asc' | 'price-desc' | 'model' | 'offers' | 'discount' | 'per-tb' | 'value';
/** 'main' (the default view), 'pro', 'all', or a value from `CategoryConfig.segments.middle`. */
export type Segment = string;

export interface Filters {
  query: string;
  groups: string[];
  sources: SourceName[];
  segment: Segment;
  maxPrice: number | null;
  minPrice?: number | null;
  numericMin?: number | null;
  numericMax?: number | null;
  includeUnknown?: boolean;
  sort: SortKey;
  /** Category-specific filters (`CategoryConfig.extraFilters`) by key; '' or missing = any; several values comma-joined (V4: any of them). */
  extra: Record<string, string>;
  saleOnly: boolean;
  lowOnly: boolean;
  /** V4: offers whose shop marks a price drop (`drop`, «Δηλωμένη από το κατάστημα»); `decl=1`. */
  declared?: boolean;
  /** V4: offers whose shipping we know («Ξέρουμε τα μεταφορικά»); `ship=1`. */
  ship?: boolean;
  /** V4: models with 2 or more offers («Μόνο με 2+ τιμές»); `two=1`. */
  two?: boolean;
  /** Pagination (not a filter: not counted, not a chip); any filter change goes back to page 1. */
  page: number;
  per: number;
  /** Pick mode (`?pick=1`, v2 step 3): the page picks a part for the build. UI state, not a filter. */
  pick: boolean;
  /** Cards or the list/table, as the visitor chose (`view=cards|table`); null = the page's default for the screen (not a filter). */
  view: 'cards' | 'table' | null;
  /** "Only compatible" in pick mode (`compat=0` = off); always true outside it. */
  compat: boolean;
}

// Prices and ages are formatted in format.ts (small, so the site shell can use it without this module).
export { formatPrice } from './format';
