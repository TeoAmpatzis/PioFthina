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
export type ListItem = { cat: Category; slug: string; savedAt: string; savedPrice: number };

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
      out.push({ cat: i.cat, slug: i.slug, savedAt: i.savedAt, savedPrice: i.savedPrice });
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
  return [{ cat: item.cat, slug: item.slug, savedAt: now, savedPrice: item.savedPrice }, ...items];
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
    .map((n) => ({ cat: n.cat, slug: n.slug, savedAt: now, savedPrice: n.savedPrice }));
  return [...fresh, ...items];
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

const add = (news: Omit<ListItem, 'savedAt'>[]) => commit(addItems(state, news, new Date().toISOString().slice(0, 10)));

export function useMyList(): {
  items: ListItem[];
  has(cat: Category, slug: string): boolean;
  toggle(item: Omit<ListItem, 'savedAt'>): ToggleResult;
  /** Removes `item`; the returned function puts it back at its place. */
  remove(item: ListItem): () => void;
  add(news: Omit<ListItem, 'savedAt'>[]): void;
} {
  const items = useSyncExternalStore(subscribe, () => state);
  return useMemo(() => ({ items, has: (cat, slug) => items.some((i) => i.cat === cat && i.slug === slug), toggle: toggleList, remove: removeWithUndo, add }), [items]);
}
