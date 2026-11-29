// «Είδες πρόσφατα» (V4 decision 9): the last products this browser opened, newest first, under one localStorage key.
// Written by the product page after its first paint (dynamic import), read by the home page; nothing else.
import type { Category } from '../types';
import { REGISTRY } from './registry';

/** localStorage key; the version is in the key and in the data, so a new format never reads an old one. */
export const RECENT_KEY = 'pfRecent:v1';
export const RECENT_MAX = 8;

/** `at` = the day it was opened (YYYY-MM-DD). The price is not kept: the home page shows today's. */
export type RecentItem = { cat: Category; slug: string; name: string; at: string };

const valid = (x: unknown): x is RecentItem => {
  const i = x as RecentItem;
  return !!i && typeof i === 'object' && i.cat in REGISTRY && typeof i.slug === 'string' && !!i.slug && typeof i.name === 'string' && typeof i.at === 'string';
};

const store = (): Storage | undefined => {
  try {
    return window.localStorage;
  } catch {
    return undefined; // blocked storage: nothing is kept
  }
};

/** Whatever is not exactly `{v: 1, items}` is an empty list; bad items are dropped. */
export function readRecent(storage: Pick<Storage, 'getItem'> | undefined = store()): RecentItem[] {
  try {
    const data = JSON.parse(storage?.getItem(RECENT_KEY) ?? 'null') as { v?: number; items?: unknown[] } | null;
    return data?.v === 1 && Array.isArray(data.items) ? data.items.filter(valid).slice(0, RECENT_MAX) : [];
  } catch {
    return [];
  }
}

/** The product first; an earlier visit of it moves up, and the oldest fall off beyond RECENT_MAX. */
export function withVisit(items: RecentItem[], item: RecentItem): RecentItem[] {
  return [item, ...items.filter((i) => i.cat !== item.cat || i.slug !== item.slug)].slice(0, RECENT_MAX);
}

function write(items: RecentItem[], storage: Pick<Storage, 'setItem' | 'removeItem'> | undefined = store()) {
  try {
    if (items.length) storage?.setItem(RECENT_KEY, JSON.stringify({ v: 1, items }));
    else storage?.removeItem(RECENT_KEY);
  } catch {
    // full or blocked storage: the visit is simply not remembered
  }
}

export const recordVisit = (item: Omit<RecentItem, 'at'>) => write(withVisit(readRecent(), { ...item, at: new Date().toISOString().slice(0, 10) }));
export const clearRecent = () => write([]);
