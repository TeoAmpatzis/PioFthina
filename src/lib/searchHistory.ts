// The search box's «Πρόσφατα»: the last searches this browser submitted from the box, newest first, under one localStorage key
// (read when the box gets focus, never at load: the box is in the first download). No imports beyond `fold`.
import { fold } from './search';

/** localStorage key; the version is in the key and in the data, so a new format never reads an old one. */
export const SEARCHES_KEY = 'pfSearches:v1';
export const SEARCHES_MAX = 8;
const QUERY_MAX = 80;

const tidy = (q: string) => q.replace(/\s+/g, ' ').trim().slice(0, QUERY_MAX).trim();

const store = (): Storage | undefined => {
  try {
    return window.localStorage;
  } catch {
    return undefined; // blocked storage: nothing is kept
  }
};

/** Whatever is not exactly `{v: 1, items}` is an empty list; anything that is not a non-empty string is dropped. */
export function readSearches(storage: Pick<Storage, 'getItem'> | undefined = store()): string[] {
  try {
    const data = JSON.parse(storage?.getItem(SEARCHES_KEY) ?? 'null') as { v?: number; items?: unknown[] } | null;
    if (data?.v !== 1 || !Array.isArray(data.items)) return [];
    return data.items.flatMap((i) => (typeof i === 'string' && tidy(i) ? [tidy(i)] : [])).slice(0, SEARCHES_MAX);
  } catch {
    return [];
  }
}

/** The search first; the same one typed before (case and accents aside) moves up, and the oldest fall off beyond SEARCHES_MAX. */
export function withSearch(items: string[], q: string): string[] {
  const t = tidy(q);
  return t ? [t, ...items.filter((i) => fold(i) !== fold(t))].slice(0, SEARCHES_MAX) : items;
}

export const withoutSearch = (items: string[], q: string): string[] => items.filter((i) => fold(i) !== fold(tidy(q)));

function write(items: string[]) {
  try {
    if (items.length) store()?.setItem(SEARCHES_KEY, JSON.stringify({ v: 1, items }));
    else store()?.removeItem(SEARCHES_KEY);
  } catch {
    // full or blocked storage: the search is simply not remembered
  }
}

export const recordSearch = (q: string) => write(withSearch(readSearches(), q));
export const forgetSearch = (q: string) => write(withoutSearch(readSearches(), q));
export const clearSearches = () => write([]);

/** The last typed word finished from the names of the hits, in their order: «ryzen 7 98» → «ryzen 7 9800x3d». At most 4; none for a finished word. */
export function completions(q: string, names: string[]): string[] {
  const tokens = q.trim().split(/\s+/).filter(Boolean);
  const last = fold(tokens.at(-1) ?? '');
  if (!last) return [];
  const head = tokens.slice(0, -1).join(' ');
  const out = new Set<string>();
  for (const name of names)
    for (const w of fold(name).split(/\s+/))
      if (w.length > last.length && w.length <= 24 && w.startsWith(last)) out.add(head ? `${head} ${w}` : w);
  return [...out].slice(0, 4);
}

/** The words the header's field holds: those of the results page on screen, nothing elsewhere. */
export const searchedTerm = (path: string, query: string) => (path === '/search' ? (new URLSearchParams(query).get('q') ?? '') : '');

/** «Πρόσφατα» shows in an empty box, and on the results page until the searched words are changed. */
export const showsRecent = (typed: string, searched: string) => !typed.trim() || typed.trim() === searched.trim();
