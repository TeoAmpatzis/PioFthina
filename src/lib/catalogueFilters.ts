import { cpuWatts } from '../engine/data/cpuPower';
import type { BaseListing, DailyLow, Imported } from '../types';
import type { CategoryRules } from './categoryRules';
import type { CategoryConfig } from './categories';
import { type Filters, type Model, type SortKey, saleOf } from './data';
import { defaultFilters, filterModels } from './filtering';
import { catalogueProducts, type CatalogueProduct } from './catalogueProducts';
import { shownAmount } from './offers';
import { recommendedScores } from './ranking';

export interface CatalogueRecord<L extends BaseListing> extends CatalogueProduct<L> {
  family: Model<L>;
}
/** Secondary ranges use only measurements present in the source contract. */
export const RANGE_FIELDS = {
  gpu: { field: 'lengthMm', label: { el: 'Μήκος (mm)', en: 'Length (mm)' } },
  cpu: { field: 'tdp', label: { el: 'Βασική ισχύς, TDP (W)', en: 'Base power, TDP (W)' } },
  ram: { field: 'speed', label: { el: 'Ταχύτητα (MT/s)', en: 'Speed (MT/s)' } },
  storage: {
    field: 'capacity',
    label: { el: 'Χωρητικότητα (GB)', en: 'Capacity (GB)' },
  },
  case: {
    field: 'gpuMaxMm',
    label: { el: 'Μέγιστο μήκος GPU (mm)', en: 'Maximum GPU length (mm)' },
  },
  psu: { field: 'watts', label: { el: 'Ισχύς (W)', en: 'Wattage (W)' } },
  cooler: {
    field: 'heightMm',
    label: { el: 'Ύψος αερόψυκτρας (mm)', en: 'Air cooler height (mm)' },
  },
} as const;

export const RANGE_UNITS: Record<string, string> = {
  gpu: 'mm',
  cpu: 'W',
  ram: 'MT/s',
  storage: 'GB',
  case: 'mm',
  psu: 'W',
  cooler: 'mm',
};
export function numericValue(l: BaseListing, cat: string): number | null {
  const range = RANGE_FIELDS[cat as keyof typeof RANGE_FIELDS];
  if (!range) return null;
  // A CPU: the maker's base power; the shops' TDP (base or turbo) only without it.
  const value = (cat === 'cpu' ? cpuWatts(l.chip).base : null) ?? (l as unknown as Record<string, unknown>)[range.field];
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}
/** Family ranking/history remain family evidence; every price/spec/source gate is listing-local. */
/** Recommended scores over the whole segment of the category, once per listings array: a filter never changes a model's score. */
const segmentScores = new WeakMap<object, Map<string, Map<string, number>>>();
function stableScores<L extends BaseListing>(all: L[], f: Filters, cfg: CategoryRules<L>): Map<string, number> {
  let bySegment = segmentScores.get(all);
  if (!bySegment) segmentScores.set(all, (bySegment = new Map()));
  const id = `${cfg.id}|${f.segment}`;
  let scores = bySegment.get(id);
  if (!scores) {
    const models = filterModels(all, { ...defaultFilters([]), segment: f.segment }, cfg);
    bySegment.set(id, (scores = recommendedScores(models, cfg.id, (cfg as { value?: (m: Model<L>) => number | null }).value)));
  }
  return scores;
}
function filterRecords<L extends BaseListing>(
  all: L[],
  f: Filters,
  cfg: CategoryRules<L>,
  history: Record<string, DailyLow[]>,
  imported: Imported,
): CatalogueRecord<L>[] {
  const scores = f.sort === 'model' ? stableScores(all, f, cfg) : null;
  // `two` is applied below, after the listing-level filters (price, spec range): two offers that both pass, not two that exist.
  const families = filterModels(all, { ...f, maxPrice: null, saleOnly: false, lowOnly: false, two: false }, cfg, history, imported);
  if (scores) for (const family of families) family.score = scores.get(family.key);
  return families.flatMap((family) => {
    const passes = (l: L) => {
      // One price rule (A6): the limits read the amount the card shows, as the "Cheapest" sort does.
      if (f.maxPrice != null && shownAmount(l) > f.maxPrice) return false;
      if (f.minPrice != null && shownAmount(l) < f.minPrice) return false;
      const v = numericValue(l, cfg.id);
      if (f.numericMin != null || f.numericMax != null) {
        if (v == null) {
          if (f.includeUnknown === false) return false;
        } else if ((f.numericMin != null && v < f.numericMin) || (f.numericMax != null && v > f.numericMax)) return false;
      }
      return (!f.saleOnly || saleOf([l], l) != null) && (!f.lowOnly || (l.lowestSince != null && l.price <= family.cheapest.price + 0.005));
    };
    if (f.two && family.listings.filter(passes).length < 2) return [];
    return catalogueProducts(cfg.id, [family])
      .filter(({ listing }) => passes(listing))
      .map((p) => ({ ...p, family }));
  });
}
/**
 * The last filter passes per listings array (QA H5): a page turn, the cards/table switch and a price sort ask for the same
 * records again, and a quick chip that isn't ticked counts exactly the rows on screen.
 */
const PASSES = 3; // the rows, the quick chips and the socket pills of one click
const passes = new WeakMap<object, { cfg: unknown; key: string; records: CatalogueRecord<BaseListing>[] }[]>();
const NO_HISTORY = {};
const NO_IMPORTED = {};
export function filterCatalogue<L extends BaseListing>(
  all: L[],
  f: Filters,
  cfg: CategoryRules<L>,
  history: Record<string, DailyLow[]> = NO_HISTORY,
  imported: Imported = NO_IMPORTED,
): CatalogueRecord<L>[] {
  const extra = Object.entries(f.extra).filter(([, v]) => v).sort(([a], [b]) => (a < b ? -1 : 1));
  // Only the Recommended order leaves something on the records (the scores); page, size, view and pick mode change none.
  const key = JSON.stringify({ ...f, extra, sort: f.sort === 'model', page: 0, per: 0, view: 0, compat: 0, pick: 0 });
  const seen = passes.get(all) ?? [];
  const hit = seen.find((p) => p.cfg === cfg && p.key === key);
  const pass = hit ?? { cfg, key, records: filterRecords(all, f, cfg, history, imported) as unknown as CatalogueRecord<BaseListing>[] };
  passes.set(all, [pass, ...seen.filter((p) => p !== pass)].slice(0, PASSES));
  return pass.records.slice() as unknown as CatalogueRecord<L>[]; // a copy: sortCatalogue sorts in place
}
/**
 * What a quick chip or a pill counts: the products that pass every current filter except the chip's own (the `extra` keys and,
 * for the motherboard sockets, `groups`), so a count says what ticking that chip would show, not what the whole category holds.
 */
export function filterWithout<L extends BaseListing>(
  all: L[],
  f: Filters,
  cfg: CategoryRules<L>,
  without: { extra?: string[]; groups?: boolean },
  history: Record<string, DailyLow[]> = {},
  imported: Imported = {},
): CatalogueRecord<L>[] {
  const extra = { ...f.extra };
  for (const k of without.extra ?? []) delete extra[k];
  return filterCatalogue(all, { ...f, extra, groups: without.groups ? [] : f.groups }, cfg, history, imported);
}

export function sortCatalogue<L extends BaseListing>(products: CatalogueRecord<L>[], f: Filters, cfg: CategoryConfig<L>): CatalogueRecord<L>[] {
  const families = [...new Map(products.map((p) => [p.familyKey, p.family])).values()];
  // The scores filterCatalogue attached (stable over the whole category); computed here only for a caller that sorts its own list.
  const scores = f.sort === 'model' && families.some((m) => m.score === undefined) ? recommendedScores(families, cfg.id, cfg.value) : new Map<string, number>();
  const scoreOf = (p: CatalogueRecord<L>) => p.family.score ?? scores.get(p.familyKey) ?? 0;
  const ratio = (p: CatalogueRecord<L>) => {
    const tb = cfg.capacityTb?.(p.listing);
    return tb ? p.listing.price / tb : Infinity;
  };
  // A monitor under 14 inches is a portable screen, not a desktop one: it sinks when the order falls back to price (no deals).
  const mini = (p: CatalogueRecord<L>) => cfg.id === 'monitor' && ((p.listing as unknown as { size?: number | null }).size ?? 99) < 14;
  return products.sort((a, b) => {
    const price = shownAmount(a.listing) - shownAmount(b.listing);
    if (f.sort === 'price-asc') return price || a.key.localeCompare(b.key);
    if (f.sort === 'price-desc') return -price || a.key.localeCompare(b.key);
    if (f.sort === 'per-tb') return ratio(a) - ratio(b) || price;
    if (f.sort === 'value') return (cfg.value?.(b.family) ?? -Infinity) - (cfg.value?.(a.family) ?? -Infinity) || price;
    if (f.sort === 'offers') return (b.listing.shopCount ?? 0) - (a.listing.shopCount ?? 0) || price;
    if (f.sort === 'discount') return (saleOf([b.listing], b.listing)?.pct ?? 0) - (saleOf([a.listing], a.listing)?.pct ?? 0) || Number(mini(a)) - Number(mini(b)) || price;
    return (
      Number(a.family.pro) - Number(b.family.pro) ||
      scoreOf(b) - scoreOf(a) ||
      cfg.tierScore(b.family) - cfg.tierScore(a.family) ||
      a.familyKey.localeCompare(b.familyKey) ||
      price
    );
  });
}

/**
 * Is there a Confirmed deal among the parts the page shows? `segment` is the view's (`Filters.segment`): with the workstation / server / NAS
 * rows hidden ('main'), their deals do not count, so a category whose only deals are server parts has no "Biggest drop" and no deal chip.
 */
export function anyDealIn<L extends BaseListing>(
  listings: L[],
  segment: string,
  cfg: { segments?: unknown; segmentOf?: (l: L) => string; isPro: (l: L) => boolean },
): boolean {
  const segOf = (l: L) => cfg.segmentOf?.(l) ?? (cfg.isPro(l) ? 'pro' : 'main');
  // The same test as the "Deals only" filter (filterCatalogue).
  return listings.some((l) => saleOf([l], l) != null && (!cfg.segments || segment === 'all' || segOf(l) === segment));
}

/**
 * The "Biggest drop" sort orders by the Confirmed deal. A category with none (peripherals: our history is under 30 days)
 * would get the cheapest-first order without a badge, so the option is hidden; an address that already chose it keeps the
 * option, with a note.
 */
export function discountSort(anyDeal: boolean, current: SortKey): 'shown' | 'note' | 'hidden' {
  if (anyDeal) return 'shown';
  return current === 'discount' ? 'note' : 'hidden';
}
