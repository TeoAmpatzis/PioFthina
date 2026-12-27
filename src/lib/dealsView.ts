// The deals page (/deals): its filters, its address and its data file (gate G4). Pure apart from loadDeals.
import type { Category, DealRow, DealsFile } from '../types';
import { HOME_MIN_SAVING } from './deals';
import { CATEGORY_LIST } from './routes';

export const MINS = [7, 15, 25, 35] as const;
export type Min = (typeof MINS)[number];
/** `alone`: our own drop that only one offer gives (`DealRow.alone`), neither confirmed nor declared. */
export const KINDS = ['all', 'confirmed', 'alone', 'declared'] as const;
export type Kind = (typeof KINDS)[number];
const kindOf = (r: DealRow): Kind => (r.alone ? 'alone' : r.kind);
/** V4 board sort: biggest drop in %, biggest drop in €, most recent (the deal's start day, confirmed rows), cheapest. */
export const SORTS = ['pct', 'eur', 'new', 'cheap'] as const;
export type Sort = (typeof SORTS)[number];
export interface DealFilters {
  min: Min;
  lowOnly: boolean;
  twoSources: boolean;
  kind: Kind;
  /** «Χωρίς server» (off by default): leave out workstation, server and NAS parts (`DealRow.pro`). */
  noPro: boolean;
  sort: Sort;
}
export type DealsQuery = DealFilters & { cat: Category | null };

/**
 * The drop in euros: from our usual price for a confirmed row, from the shop's stated percentage for a declared one
 * (the price it says it had). Rows of an older deals.json without `ref` fall back to the percentage too.
 */
export const dropEur = (r: DealRow): number => (r.ref != null ? r.ref - r.price : r.pct < 100 ? (r.price * r.pct) / (100 - r.pct) : 0);

const ORDER: Record<Sort, (a: DealRow, b: DealRow) => number> = {
  pct: (a, b) => b.pct - a.pct,
  eur: (a, b) => dropEur(b) - dropEur(a),
  new: (a, b) => (b.since ?? '').localeCompare(a.since ?? '') || b.pct - a.pct,
  cheap: (a, b) => a.price - b.price,
};

/** Rows that pass the filters, in the chosen order (biggest drop first by default), then by name. A deal saving under HOME_MIN_SAVING € is not listed (the home page's rule). */
export function filterDeals(rows: DealRow[], f: Partial<DealFilters> & Pick<DealFilters, 'min' | 'lowOnly' | 'twoSources' | 'kind'>): DealRow[] {
  const by = ORDER[f.sort ?? 'pct'];
  return rows
    .filter((r) => r.pct >= f.min && dropEur(r) >= HOME_MIN_SAVING && (!f.lowOnly || r.low) && (!f.twoSources || r.sources >= 2) && (f.kind === 'all' || kindOf(r) === f.kind) && (!f.noPro || !r.pro))
    .sort((a, b) => by(a, b) || a.name.localeCompare(b.name));
}

/** "?cat=gpu&min=15&low=1&two=1&kind=confirmed&nopro=1&sort=eur" → filters; an unknown value falls back to its default. */
export function parseDealsQuery(search: string): DealsQuery {
  const q = new URLSearchParams(search);
  const cat = q.get('cat');
  const min = Number(q.get('min'));
  const kind = q.get('kind');
  const sort = q.get('sort');
  return {
    cat: (CATEGORY_LIST as string[]).includes(cat ?? '') ? (cat as Category) : null,
    min: (MINS as readonly number[]).includes(min) ? (min as Min) : 7,
    lowOnly: q.get('low') === '1',
    twoSources: q.get('two') === '1',
    kind: (KINDS as readonly string[]).includes(kind ?? '') ? (kind as Kind) : 'all',
    noPro: q.get('nopro') === '1',
    sort: (SORTS as readonly string[]).includes(sort ?? '') ? (sort as Sort) : 'pct',
  };
}

/** "?page=3" → 3; anything that is not a whole number from 2 up is page 1. */
export function dealsPage(search: string): number {
  const p = Number(new URLSearchParams(search).get('page'));
  return Number.isInteger(p) && p > 1 ? p : 1;
}

/** The page's address for these filters (and page `page`), defaults left out. */
export function dealsQuery(f: DealsQuery, page = 1): string {
  const q = new URLSearchParams();
  if (f.cat) q.set('cat', f.cat);
  if (f.min !== 7) q.set('min', String(f.min));
  if (f.lowOnly) q.set('low', '1');
  if (f.twoSources) q.set('two', '1');
  if (f.kind !== 'all') q.set('kind', f.kind);
  if (f.noPro) q.set('nopro', '1');
  if (f.sort !== 'pct') q.set('sort', f.sort);
  if (page > 1) q.set('page', String(page));
  const s = q.toString();
  return `/deals${s ? `?${s}` : ''}`;
}

let pending: Promise<DealsFile> | null = null;
/** /data/deals.json of the build `builtAt` (`?v=`, like the model files); a failure is forgotten so Retry asks again. */
export function loadDeals(builtAt: string): Promise<DealsFile> {
  pending ??= fetch(`/data/deals.json?v=${builtAt}`)
    .then((r) => {
      if (!r.ok) throw new Error(`deals.json: HTTP ${r.status}`);
      return r.json() as Promise<DealsFile>;
    })
    .catch((e: unknown) => {
      pending = null;
      throw e;
    });
  return pending;
}
