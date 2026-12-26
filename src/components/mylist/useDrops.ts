// The model data behind "My list": the header badge and bottom bar count the products whose price is now below the one
// saved (useDrops, the DROPS_CHECK newest items only), the page shows every item (useEntries). One request per item for
// the whole session, shared by both, at most MAX_IN_FLIGHT at a time (several items often share one model chunk, which
// modelData fetches once). Nothing is requested for an empty list, nor before the first paint.
// shortcut: the badge counts only the DROPS_CHECK newest items; all of them would need one small build file with today's price per slug.
import { useEffect, useSyncExternalStore } from 'react';
import { loadManifest } from '../../lib/manifest';
import { DROPS_CHECK, type ListItem } from '../../lib/myList';
import { afterFirstPaint } from '../../lib/paint';
import type { ModelEntry } from '../../types';

/** `price`: the model's cheapest product price today (no shipping), what `ListItem.savedPrice` was measured with. */
export type Loaded = { status: 'ok'; entry: ModelEntry; price: number } | { status: 'gone' } | { status: 'error' };

const MAX_IN_FLIGHT = 3;
const results = new Map<string, Loaded>();
const asked = new Set<string>();
const waiting: (() => void)[] = [];
const listeners = new Set<() => void>();
let active = 0;
let version = 0;

/** What is looked up: any product of a list or of a shared link. */
type Ref = Pick<ListItem, 'cat' | 'slug'>;
const keyOf = (i: Ref) => `${i.cat}/${i.slug}`;
const cents = (n: number) => Math.round(n * 100);
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

async function fetchItem(i: Ref): Promise<Loaded> {
  try {
    const { loadModel, resolveModel } = await import('../../lib/modelData');
    const { builtAt } = await loadManifest();
    let entry = await loadModel(i.cat, i.slug, builtAt);
    if (!entry) {
      // Renamed since it was saved: follow the alias, inside the same build.
      const moved = await resolveModel(i.cat, i.slug);
      if (moved.kind === 'moved') entry = await loadModel(i.cat, moved.slug, builtAt);
    }
    return entry?.listings.length ? { status: 'ok', entry, price: Math.min(...entry.listings.map((l) => l.price)) } : { status: 'gone' };
  } catch {
    return { status: 'error' }; // kept for this visit: a reload asks again
  }
}

function request(i: Ref) {
  const k = keyOf(i);
  if (asked.has(k)) return;
  asked.add(k);
  const run = () => {
    active++;
    void fetchItem(i).then((r) => {
      results.set(k, r);
      active--;
      waiting.shift()?.();
      version++;
      listeners.forEach((l) => l());
    });
  };
  if (active < MAX_IN_FLIGHT) run();
  else waiting.push(run);
}

/** What each of the first `max` items loaded to (undefined while it is on its way). */
export function useEntries(items: Ref[], max = items.length): (i: Ref) => Loaded | undefined {
  useSyncExternalStore(subscribe, () => version);
  const wanted = items.slice(0, max);
  const sig = wanted.map(keyOf).join('|');
  useEffect(() => {
    if (!sig) return;
    return afterFirstPaint(() => wanted.forEach(request));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `wanted` is rebuilt every render; its content is `sig`
  }, [sig]);
  return (i) => results.get(keyOf(i));
}

/** Cents the price fell since the item was saved: > 0 down, < 0 up, 0 the same. */
export const fall = (item: ListItem, price: number) => (item.savedPrice > 0 ? cents(item.savedPrice) - cents(price) : 0);

/** How many of the newest `max` items now cost less than when saved; null for an empty list and until every one has loaded. */
export function useDrops(items: ListItem[], max = DROPS_CHECK): number | null {
  const get = useEntries(items, max);
  if (!items.length) return null;
  const seen = items.slice(0, max).map((i) => [i, get(i)] as const);
  if (seen.some(([, r]) => !r)) return null;
  return seen.filter(([i, r]) => r?.status === 'ok' && fall(i, r.price) > 0).length;
}
