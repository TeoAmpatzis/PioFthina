import { search, type Hit, type PreparedIndex, type SearchOffersFile } from './search';
import { CATEGORY_LIST } from './routes';
import { SOURCE_NAMES } from './sources';
import type { Category, SourceName } from '../types';

/** `sources`: only offers of these sources (the «Πηγή» filter, `?source=skroutz&source=eshop`); absent = all. */
export interface SearchState { q: string; cat?: Category; sources?: SourceName[]; min?: number; max?: number; sort: 'relevance' | 'price-asc' | 'price-desc'; page: number }
/** A result: `price` is the cheapest price of the chosen sources, `offers` and `sources` count what the filter leaves. */
export type Row = Hit & { cat: Category; offers: number; sources: number };
export const SEARCH_PAGE_SIZE = 24;
export function parseSearch(query: string): SearchState {
  const p = new URLSearchParams(query);
  const price = (key: string) => { const value = p.get(key); const n = Number(value); return value?.trim() && Number.isFinite(n) && n >= 0 ? n : undefined; };
  let min = price('min'), max = price('max');
  if (min != null && max != null && min > max) [min, max] = [max, min];
  const cat = p.get('cat') as Category;
  const sort = p.get('sort');
  const page = Number(p.get('page'));
  const sources = SOURCE_NAMES.filter((s) => p.getAll('source').includes(s));
  return { q: (p.get('q') ?? '').trim().slice(0, 500), ...(CATEGORY_LIST.includes(cat) ? { cat } : {}), ...(sources.length ? { sources } : {}), ...(min != null ? { min } : {}), ...(max != null ? { max } : {}), sort: sort === 'price-asc' || sort === 'price-desc' ? sort : 'relevance', page: Number.isSafeInteger(page) && page > 0 ? page : 1 };
}
export function searchUrl(state: SearchState): string {
  const p = new URLSearchParams();
  if (state.q) p.set('q', state.q);
  if (state.cat) p.set('cat', state.cat);
  for (const s of state.sources ?? []) p.append('source', s);
  if (state.min != null) p.set('min', String(state.min));
  if (state.max != null) p.set('max', String(state.max));
  if (state.sort !== 'relevance') p.set('sort', state.sort);
  if (state.page > 1) p.set('page', String(state.page));
  return '/search' + (p.size ? `?${p}` : '');
}
/** A row of the offers file as {source, listings, price} (flat triples). */
function offersOf(row: number[] = []) {
  const out: { source: SourceName; n: number; price: number }[] = [];
  for (let i = 0; i + 2 < row.length; i += 3) out.push({ source: SOURCE_NAMES[row[i]], n: row[i + 1], price: row[i + 2] });
  return out;
}
export function searchResults(index: PreparedIndex, state: SearchState, offers: SearchOffersFile) {
  const picked = state.sources ?? [];
  const inRange = (price: number) => (state.min == null || price >= state.min) && (state.max == null || price <= state.max);
  const counts: Partial<Record<Category, number>> = {};
  const sourceCounts: Partial<Record<SourceName, number>> = {}; // listings per source with every filter but the source filter on
  const seen = new Set<SourceName>();
  const all: Row[] = [];
  for (const group of search(index, state.q, Number.MAX_SAFE_INTEGER)) {
    const table = offers.cats[group.cat];
    const mine: Row[] = [];
    for (const hit of group.hits) {
      const list = offersOf(table?.[hit.rank]);
      const used = picked.length ? list.filter((o) => picked.includes(o.source)) : list;
      if (picked.length && !used.length) continue;
      const price = used.length ? Math.min(...used.map((o) => o.price)) : hit.price;
      if (!inRange(price)) continue;
      counts[group.cat] = (counts[group.cat] ?? 0) + 1;
      if (state.cat && state.cat !== group.cat) continue;
      for (const o of list) if (inRange(o.price)) sourceCounts[o.source] = (sourceCounts[o.source] ?? 0) + o.n;
      for (const o of used) seen.add(o.source);
      mine.push({ ...hit, cat: group.cat, price, offers: used.reduce((n, o) => n + o.n, 0), sources: used.length });
    }
    if (state.sort !== 'relevance') mine.sort((a, b) => state.sort === 'price-asc' ? a.price - b.price : b.price - a.price);
    all.push(...mine);
  }
  const pages = Math.max(1, Math.ceil(all.length / SEARCH_PAGE_SIZE));
  const page = Math.min(state.page, pages);
  return { hits: all.slice((page - 1) * SEARCH_PAGE_SIZE, page * SEARCH_PAGE_SIZE), total: all.length, offers: all.reduce((n, r) => n + r.offers, 0), sources: seen.size, counts, sourceCounts, page, pages };
}
