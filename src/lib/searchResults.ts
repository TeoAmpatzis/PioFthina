import { namedCategory } from './categoryIntent';
import { makerOf, search, type Hit, type PreparedIndex, type SearchOffersFile } from './search';
import { CATEGORY_LIST } from './routes';
import { SOURCE_NAMES } from './sources';
import type { Category, SourceName } from '../types';

/** `sources`: only offers of these sources (the «Πηγή» filter, `?source=skroutz&source=eshop`); absent = all. */
export interface SearchState { q: string; cat?: Category; sources?: SourceName[]; /** Only models of these makers (`?maker=Asus&maker=Gigabyte`). */ makers?: string[]; /** `?exact=1`: no reading of the query as Greek-layout Latin (the «Ψάξε ακριβώς» link). */ exact?: true; min?: number; max?: number; sort: 'relevance' | 'price-asc' | 'price-desc'; page: number }
/** A result: `price` is the cheapest price of the chosen sources, `offers` and `sources` count what the filter leaves. */
export type Row = Hit & { cat: Category; offers: number; sources: number; /** The maker the model's name starts with (search.makerOf). */ maker?: string };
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
  const makers = [...new Set(p.getAll('maker').map((m) => m.trim().slice(0, 80)).filter(Boolean))].slice(0, 30);
  return { q: (p.get('q') ?? '').trim().slice(0, 500), ...(CATEGORY_LIST.includes(cat) ? { cat } : {}), ...(sources.length ? { sources } : {}), ...(makers.length ? { makers } : {}), ...(p.get('exact') === '1' ? { exact: true as const } : {}), ...(min != null ? { min } : {}), ...(max != null ? { max } : {}), sort: sort === 'price-asc' || sort === 'price-desc' ? sort : 'relevance', page: Number.isSafeInteger(page) && page > 0 ? page : 1 };
}
export function searchUrl(state: SearchState): string {
  const p = new URLSearchParams();
  if (state.q) p.set('q', state.q);
  if (state.cat) p.set('cat', state.cat);
  for (const s of state.sources ?? []) p.append('source', s);
  for (const m of state.makers ?? []) p.append('maker', m);
  if (state.min != null) p.set('min', String(state.min));
  if (state.max != null) p.set('max', String(state.max));
  if (state.sort !== 'relevance') p.set('sort', state.sort);
  if (state.exact) p.set('exact', '1');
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
  const makerCounts: Record<string, number> = {}; // models per maker with every filter but the maker filter on
  const sourceCounts: Partial<Record<SourceName, number>> = {}; // listings per source with every filter but the source filter on
  const seen = new Set<SourceName>();
  const all: Row[] = [];
  for (const group of search(index, state.q, Number.MAX_SAFE_INTEGER)) {
    const table = offers.cats[group.cat];
    const indexCat = index.cats.find((c) => c.cat === group.cat)!;
    const mine: Row[] = [];
    for (const hit of group.hits) {
      const list = offersOf(table?.[hit.rank]);
      const used = picked.length ? list.filter((o) => picked.includes(o.source)) : list;
      if (picked.length && !used.length) continue;
      const price = used.length ? Math.min(...used.map((o) => o.price)) : hit.price;
      if (!inRange(price)) continue;
      const maker = makerOf(indexCat, hit.name);
      if (maker && (!state.cat || state.cat === group.cat)) makerCounts[maker] = (makerCounts[maker] ?? 0) + 1;
      if (state.makers?.length && !(maker && state.makers.includes(maker))) continue;
      counts[group.cat] = (counts[group.cat] ?? 0) + 1;
      if (state.cat && state.cat !== group.cat) continue;
      for (const o of list) if (inRange(o.price)) sourceCounts[o.source] = (sourceCounts[o.source] ?? 0) + o.n;
      for (const o of used) seen.add(o.source);
      mine.push({ ...hit, ...(maker && { maker }), cat: group.cat, price, offers: used.reduce((n, o) => n + o.n, 0), sources: used.length });
    }
    if (state.sort !== 'relevance') mine.sort((a, b) => state.sort === 'price-asc' ? a.price - b.price : b.price - a.price);
    all.push(...mine);
  }
  const pages = Math.max(1, Math.ceil(all.length / SEARCH_PAGE_SIZE));
  const page = Math.min(state.page, pages);
  return { hits: all.slice((page - 1) * SEARCH_PAGE_SIZE, page * SEARCH_PAGE_SIZE), total: all.length, offers: all.reduce((n, r) => n + r.offers, 0), sources: seen.size, counts, sourceCounts, makerCounts, page, pages };
}

/** A query that found nothing but names a category next to a product («οθόνη samsung»): the address of its other words inside that category, when they find something there. */
export function namedCategoryUrl(index: PreparedIndex, query: string, offers: SearchOffersFile): string | null {
  const named = namedCategory(query);
  if (!named?.rest.length) return null;
  const state: SearchState = { q: named.rest.join(' '), cat: named.cat, sort: 'relevance', page: 1 };
  return searchResults(index, state, offers).total ? searchUrl(state) : null;
}

/**
 * For a query that found nothing: close ones that find something, each under its own query. A query that names a category
 * offers that category first, without the words that find nothing there ("iphone samsung ssd 1tb" → Samsung 1TB drives);
 * then, as always, the query with its last words dropped.
 */
export function nearestResults(index: PreparedIndex, query: string, offers: SearchOffersFile): { q: string; rows: Row[] }[] {
  const find = (words: string[], cat?: Category) => searchResults(index, { q: words.join(' '), ...(cat && { cat }), sort: 'relevance', page: 1 }, offers);
  const out: { q: string; rows: Row[] }[] = [];
  const named = namedCategory(query);
  if (named) {
    const kept: string[] = [];
    for (const word of named.rest) if (find([...kept, word], named.cat).total) kept.push(word);
    if (kept.length) out.push({ q: named.words.filter((w) => kept.includes(w) || !named.rest.includes(w)).join(' '), rows: find(kept, named.cat).hits.slice(0, 3) });
  }
  const words = query.split(/\s+/);
  for (let n = words.length - 1; n > 0; n--) {
    const r = find(words.slice(0, n));
    if (!r.total) continue;
    const rows = r.hits.slice(0, 3).filter((h) => !out[0]?.rows.some((f) => f.cat === h.cat && f.slug === h.slug));
    if (rows.length) out.push({ q: words.slice(0, n).join(' '), rows });
    break;
  }
  return out;
}

/** A strong match: every word of the query is in the name, or the query is in it once spaces are ignored ("rtx5070"). */
export function isStrong(name: string, q: string) {
  const words = (s: string) => s.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const typed = words(q);
  const lower = name.toLowerCase();
  return typed.length > 0 && (typed.every((w) => lower.includes(w)) || words(name).join('').includes(typed.join('')));
}

/** Every maker of the results with its count, most models first; a ticked maker the other filters leave empty stays, with 0, so it can be unticked. */
export function makerOptions(counts: Record<string, number>, ticked: string[] = []) {
  const all = { ...Object.fromEntries(ticked.map((m) => [m, 0])), ...counts };
  return Object.entries(all).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([m, n]) => ({ value: m, label: m, count: n }));
}
