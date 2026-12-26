// "My list" (Task 3.4, gates G1 + G2): the products this browser keeps an eye on, in localStorage under one key.
// Same shape as the comparison's store (compare/store.ts + session.ts): pure rules first, then the one shared state
// every heart, the badge and the page read, kept in sync with other tabs. Never imported by the shell's first
// download: the heart, the badge and the page are lazy (components/mylist).
import { useMemo, useSyncExternalStore } from 'react';
import type { Category } from '../types';
import { REGISTRY } from './registry';

/** localStorage key; the version is in the key and in the data, so a new format never reads an old one. */
export const LIST_KEY = 'pfList:v1';
export const LIST_MAX = 50;
/** The header badge and the bottom bar look at this many of the newest items only (one model chunk each, at most). */
export const DROPS_CHECK = 12;

/** `savedPrice` = the model's cheapest product price (no shipping) on the day it was saved. */
export type ListItem = { cat: Category; slug: string; savedAt: string; savedPrice: number; name?: string };

/** The product's name as saved, shown until its price data loads; anything else stored there is dropped. */
const named = (n: unknown): { name?: string } => (typeof n === 'string' && n ? { name: n.slice(0, 200) } : {});

const valid = (x: unknown): x is ListItem => {
  const i = x as Partial<ListItem> | null;
  return (
    !!i &&
    typeof i.cat === 'string' &&
    Object.prototype.hasOwnProperty.call(REGISTRY, i.cat) &&
    REGISTRY[i.cat].visible &&
    typeof i.slug === 'string' &&
    i.slug.length > 0 &&
    i.slug.length <= 120 &&
    typeof i.savedAt === 'string' &&
    typeof i.savedPrice === 'number' &&
    Number.isFinite(i.savedPrice)
  );
};

/** Storage can be missing, blocked or hold anything: whatever is not exactly `{v: 1, items}` is an empty list; bad items are dropped. */
export function readList(storage?: Pick<Storage, 'getItem'>): ListItem[] {
  try {
    const raw: unknown = JSON.parse(storage?.getItem(LIST_KEY) ?? '');
    const items = (raw as { v?: unknown; items?: unknown } | null)?.v === 1 ? (raw as { items: unknown }).items : null;
    if (!Array.isArray(items)) return [];
    const seen = new Set<string>();
    const out: ListItem[] = [];
    for (const i of items) {
      if (!valid(i) || seen.has(`${i.cat}/${i.slug}`) || out.length >= LIST_MAX) continue;
      seen.add(`${i.cat}/${i.slug}`);
      out.push({ cat: i.cat, slug: i.slug, savedAt: i.savedAt, savedPrice: i.savedPrice, ...named(i.name) });
    }
    return out;
  } catch {
    return [];
  }
}

/**
 * In the list → out; else in, first. A full list is returned unchanged (the same array): nothing is ever pushed out
 * silently (owner 2026-11-29), the caller says the list is full.
 */
/** True when every item was saved less than a day before `now` (ms): too soon to say whether anything got cheaper. */
export const allFresh = (items: ListItem[], now: number): boolean => items.every((i) => now - Date.parse(i.savedAt) < 864e5);

export function toggleItem(items: ListItem[], item: Omit<ListItem, 'savedAt'>, now: string): ListItem[] {
  const same = (i: Pick<ListItem, 'cat' | 'slug'>) => i.cat === item.cat && i.slug === item.slug;
  if (items.some(same)) return items.filter((i) => !same(i));
  if (items.length >= LIST_MAX) return items;
  return [{ cat: item.cat, slug: item.slug, savedAt: now, savedPrice: item.savedPrice, ...named(item.name) }, ...items];
}

/** Puts a removed item back at its old place (Undo); nothing when it is back already or the list is full. */
export function restoreItem(items: ListItem[], item: ListItem, index: number): ListItem[] {
  if (items.length >= LIST_MAX || items.some((i) => i.cat === item.cat && i.slug === item.slug)) return items;
  const at = Math.min(Math.max(index, 0), items.length);
  return [...items.slice(0, at), item, ...items.slice(at)];
}

/** Add only: items already on the list and repeats inside `news` are skipped (never removed), the first of `news` ends up first, and only the room left is used so no saved item falls off. */
export function addItems(items: ListItem[], news: Omit<ListItem, 'savedAt'>[], now: string): ListItem[] {
  const seen = new Set(items.map((i) => `${i.cat}/${i.slug}`));
  const fresh = news
    .filter((n) => !seen.has(`${n.cat}/${n.slug}`) && seen.add(`${n.cat}/${n.slug}`))
    .slice(0, Math.max(LIST_MAX - items.length, 0))
    .map((n) => ({ cat: n.cat, slug: n.slug, savedAt: now, savedPrice: n.savedPrice, ...named(n.name) }));
  return [...fresh, ...items];
}

/** The list as a file to keep or move: the stored shape plus `app` and the day, so `readList` reads it back with the same checks. */
export const exportList = (items: ListItem[], today: string): string => JSON.stringify({ app: 'PioFthina', v: 1, exported: today, items }, null, 2);

/** The items of a list file, or null when it is not a v1 list or holds no usable item. A date must start YYYY-MM-DD and parse, a day or a full timestamp as the store holds them (the page's "since you saved it" text reads it). */
export function parseListFile(text: string): ListItem[] | null {
  // A file's price must be above zero (D18); a stored item with none is kept and shows no change.
  const items = readList({ getItem: () => text }).filter((i) => i.savedPrice > 0 && /^\d{4}-\d{2}-\d{2}/.test(i.savedAt) && !Number.isNaN(Date.parse(i.savedAt)));
  return items.length ? items : null;
}

export type MergeResult = { next: ListItem[]; added: number; already: number; noRoom: number };

/**
 * Adds a file's items keeping their own date and price (`addItems` would stamp today). What is on the list stays as it is, an item
 * already there is skipped, only the room left is used (the newest of the file first; nothing saved is ever pushed out), and each
 * added item goes where its date puts it, since the "saved" order is the array order.
 */
export function mergeItems(items: ListItem[], incoming: ListItem[]): MergeResult {
  const key = (i: Pick<ListItem, 'cat' | 'slug'>) => `${i.cat}/${i.slug}`;
  const local = new Set(items.map(key));
  const seen = new Set<string>();
  const file = incoming.filter((i) => !seen.has(key(i)) && seen.add(key(i)));
  const fresh = file.filter((i) => !local.has(key(i))).sort((a, b) => b.savedAt.localeCompare(a.savedAt));
  const take = fresh.slice(0, Math.max(LIST_MAX - items.length, 0));
  const next = [...items];
  for (const t of take) {
    const at = next.findIndex((i) => i.savedAt < t.savedAt);
    next.splice(at < 0 ? next.length : at, 0, t);
  }
  return { next, added: take.length, already: file.length - fresh.length, noRoom: fresh.length - take.length };
}

const storage = (): Storage | undefined => {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage;
  } catch {
    return undefined; // blocked storage: this tab keeps working from memory
  }
};

/** The shell badge listens for this name; it cannot import this file (it is not in the first download). */
export const LIST_EVENT = 'pfList:change';
let state: ListItem[] = readList(storage());
const listeners = new Set<() => void>();
let stopTabs: (() => void) | undefined;

function commit(next: ListItem[]) {
  state = next;
  try {
    storage()?.setItem(LIST_KEY, JSON.stringify({ v: 1, items: next }));
  } catch {
    /* full or blocked: this tab keeps the list in memory only */
  }
  listeners.forEach((l) => l());
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(LIST_EVENT)); // the shell's badge (src/shell/ListBadge.tsx) loads only once a list exists
}

function subscribe(l: () => void) {
  listeners.add(l);
  if (listeners.size === 1) {
    state = readList(storage());
    const onStorage = (e: StorageEvent) => {
      if (e.key !== LIST_KEY && e.key !== null) return;
      state = readList({ getItem: () => e.newValue });
      listeners.forEach((f) => f());
    };
    window.addEventListener('storage', onStorage);
    stopTabs = () => window.removeEventListener('storage', onStorage);
  }
  return () => {
    listeners.delete(l);
    if (listeners.size === 0) stopTabs?.();
  };
}

export type ToggleResult = 'added' | 'removed' | 'full';

export const currentList = (): ListItem[] => state;

export const toggleList = (item: Omit<ListItem, 'savedAt'>): ToggleResult => {
  const next = toggleItem(state, item, new Date().toISOString().slice(0, 10));
  if (next === state) return 'full';
  const had = state.length > next.length;
  commit(next);
  return had ? 'removed' : 'added';
};

/** Removes an item and returns what Undo needs: puts it back where it was. */
export const removeWithUndo = (item: ListItem): (() => void) => {
  const index = state.findIndex((i) => i.cat === item.cat && i.slug === item.slug);
  const gone = state[index];
  if (index >= 0) commit(state.filter((_, k) => k !== index));
  return () => commit(restoreItem(state, gone ?? item, Math.max(index, 0)));
};

/** Merges a list file (see `mergeItems`) and keeps the result; the tabs and the header badge follow through `commit`. */
const importItems = (incoming: ListItem[]): MergeResult => {
  const r = mergeItems(state, incoming);
  if (r.added) commit(r.next);
  return r;
};

const add = (news: Omit<ListItem, 'savedAt'>[]) => commit(addItems(state, news, new Date().toISOString().slice(0, 10)));

export function useMyList(): {
  items: ListItem[];
  has(cat: Category, slug: string): boolean;
  toggle(item: Omit<ListItem, 'savedAt'>): ToggleResult;
  /** Removes `item`; the returned function puts it back at its place. */
  remove(item: ListItem): () => void;
  add(news: Omit<ListItem, 'savedAt'>[]): void;
  /** Adds the items of a list file with their own dates and prices. */
  importFile(incoming: ListItem[]): MergeResult;
} {
  const items = useSyncExternalStore(subscribe, () => state);
  return useMemo(() => ({ items, has: (cat, slug) => items.some((i) => i.cat === cat && i.slug === slug), toggle: toggleList, remove: removeWithUndo, add, importFile: importItems }), [items]);
}
