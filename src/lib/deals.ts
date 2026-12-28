// Deals from price history (design 2026-11-08 WS2). The site used to copy the shops' own discount badges, which were
// right about a third of the time (a price flat for 30 days with a "-37%" badge, a wrong price counted as a sale).
// A deal is decided from our own daily lows instead, the way PriceSpy and Keepa do (a reference from history, not a label):
//   deal    price is at least DEAL_THRESHOLD under the median of the daily lows of the REFERENCE_DAYS days before today,
//           and at most MAX_DROP under it, with offers from MIN_SHOPS sources, and our own record is REFERENCE_DAYS old
//   lowest  price is strictly under every earlier low (our own and Skroutz's imported one) and at least LOWEST_MARGIN under that reference
// Pure functions: `today` is a parameter, so build and tests agree.

import type { DailyLow, Imported } from '../types';
import { trustedImportedLow, untrustedPoints } from './dips';
import { ABOUT, confirmedLow, MIN_PEERS, oddFrom, PEER_LOW, type Odd } from './sanity';

export const DEAL_THRESHOLD = 0.07;
export const LOWEST_MARGIN = 0.03;
export const REFERENCE_DAYS = 30;
/** Daily lows needed in the window before a reference means anything. */
export const MIN_POINTS = 10;
/** Distinct shops that must list the model today (owner 2026-11-29: a deal one source states alone is not Confirmed). */
export const MIN_SHOPS = 2;
/** Days between the first point we scraped ourselves and today before a deal is Confirmed (owner 2026-11-29). */
export const CONFIRMED_MIN_DAYS = REFERENCE_DAYS;
/** History needed before "lowest" means something (src/lib/data.ts LOW_MIN_DAYS is this value). */
export const LOWEST_MIN_DAYS = 60;
/**
 * A drop above this is far more often a wrong listing than a real price (a single listing has no peers for the suspect-price check).
 * `dealOf` hides it (never clamps it to this value), so no badge, sort or page shows one; exactly this much still shows.
 */
export const MAX_DROP = 50;
export const HOME_MAX_DROP = MAX_DROP;
/** «Falling now» and the deals page need at least this many euros saved: -50% on a 5 € cable is not news. */
export const HOME_MIN_SAVING = 5;
/** A deal is Confirmed only when a second offer is at most this many times its price (owner 2026-12-27); else it is shown as `alone`, never left out. */
export const NEXT_OFFER_MAX = 1.25;
/**
 * A cheapest price over this many times the median of its whole earlier history is marked as unusually high.
 * shortcut: a price that stayed high for most of the history moves the median and is no longer marked.
 */
export const USUAL_HIGH = 3;

export interface Deal {
  /** Whole percent under the reference, e.g. 10. */
  pct: number;
  /** The median of the daily lows over the reference window. */
  reference: number;
  days: number;
}

export interface Lowest {
  /** First day of the history it is compared with (YYYY-MM-DD). */
  since: string;
}

type Point = DailyLow & { g?: 1; i?: 1; source?: string };

const DAY = 864e5;
const median = (values: number[]) => {
  const s = [...values].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};

/** Median of the trusted daily lows in [today - REFERENCE_DAYS, today), or null with fewer than MIN_POINTS. */
function reference(points: Point[] | undefined, today: string): number | null {
  if (!points?.length) return null;
  const bad = untrustedPoints(points);
  const from = new Date(Date.parse(today) - REFERENCE_DAYS * DAY).toISOString().slice(0, 10);
  const inWindow = points.filter((p) => p.d >= from && p.d < today && !bad.has(p)).map((p) => p.min);
  return inWindow.length >= MIN_POINTS ? median(inWindow) : null;
}

/**
 * The first day we scraped the model ourselves (a point without the import mark `i`), or null. Skroutz's imported days are
 * one source at a higher level than our 5-shop minimum, so they say nothing about how long we have followed the price.
 */
export function ownSince(points: readonly { d: string; i?: 1 }[] | undefined): string | null {
  let first: string | null = null;
  for (const p of points ?? []) if (!p.i && (first == null || p.d < first)) first = p.d;
  return first;
}

/** Whole days from `since` to `today`. */
export const daysBetween = (since: string, today: string) => Math.round((Date.parse(today) - Date.parse(since)) / DAY);

/** A model's cheapest price under this share of its median listing price gets no deal and no lowest badge. */
const OUTLIER_SHARE = 0.4;
/** The one Confirmed rule: every badge, sort, page and file reads the deal this decides (withDeals marks the listings). */
export function dealOf(points: Point[] | undefined, price: number, shops: number, today: string): Deal | null {
  if (shops < MIN_SHOPS) return null;
  const since = ownSince(points);
  if (since == null || daysBetween(since, today) < CONFIRMED_MIN_DAYS) return null;
  const ref = reference(points, today);
  if (ref == null || ref <= 0 || price > ref * (1 - DEAL_THRESHOLD)) return null;
  if (price < ref * (1 - MAX_DROP / 100)) return null; // hidden, not clamped: a bigger drop is a wrong listing
  return { pct: Math.round((1 - price / ref) * 100), reference: ref, days: REFERENCE_DAYS };
}

/**
 * The first day of the deal that runs today: the run of days just before today whose own daily low was a deal too (7% under
 * the median of the 30 days before that day), stopping at the first day that was not, at most REFERENCE_DAYS back. Today
 * when yesterday was no deal. Only the page's «Πιο πρόσφατες» sort reads it.
 */
export function dealSince(points: Point[] | undefined, today: string): string {
  const bad = untrustedPoints(points ?? []);
  const limit = new Date(Date.parse(today) - REFERENCE_DAYS * DAY).toISOString().slice(0, 10);
  let since = today;
  for (const p of [...(points ?? [])].filter((p) => p.d < today && p.d >= limit && !bad.has(p)).sort((a, b) => b.d.localeCompare(a.d))) {
    const ref = reference(points, p.d);
    if (ref == null || p.min > ref * (1 - DEAL_THRESHOLD)) break;
    since = p.d;
  }
  return since;
}

export function lowestOf(points: Point[] | undefined, imp: Imported[string] | undefined, price: number, today: string): Lowest | null {
  const ref = reference(points, today);
  if (ref == null || price > ref * (1 - LOWEST_MARGIN)) return null;
  const bad = untrustedPoints(points ?? []);
  const past = (points ?? []).filter((p) => p.d < today && !bad.has(p));
  const importedLow = trustedImportedLow(imp, points ?? [], bad);
  const since = [past[0]?.d, importedLow?.since].filter((d): d is string => !!d).sort()[0];
  if (!since || Date.parse(today) - Date.parse(since) < LOWEST_MIN_DAYS * DAY) return null;
  const earlier = Math.min(...past.map((p) => p.min), importedLow?.low ?? Infinity);
  return price < earlier - 0.005 ? { since } : null;
}

/** What a listing carries about its model's deal (build time, `withDeals`); absent when there is none. */
export interface DealFields {
  dealPct?: number;
  dealRef?: number;
  /** The deal is that one offer's alone (NEXT_OFFER_MAX): shown, but not as Confirmed. */
  dealAlone?: true;
  lowestSince?: string;
  /** The usual price, present only when today's cheapest is over USUAL_HIGH times it. */
  highRef?: number;
  /** The usual price, only on a listing under sanity.PEER_LOW of it whose model has too few listings to judge it by. */
  lowRef?: number;
}

/** Every trusted daily low before today; empty with fewer than MIN_POINTS. */
function pastLows(marked: Point[] | undefined, today: string): Point[] {
  // Owner 2026-12-28: no badge may disappear, so days a suspect offer set (`g`, derive.withSuspectLows) still count here.
  const points = marked?.map((p) => ({ ...p, g: undefined }));
  const bad = untrustedPoints(points ?? []);
  const past = (points ?? []).filter((p) => p.d < today && !bad.has(p));
  return past.length < MIN_POINTS ? [] : past;
}

/**
 * Whether an offer is far from its model's usual price (the median of its past daily lows). Null also with too little
 * history, and when the model stood at about this price for MIN_POINTS days: for a low price only another source's days
 * count, since a wrong low offer writes itself into the daily lows (HP 500: 55 € for 20 days, then a 6 € offer for 24).
 */
export function oddAgainstPast(points: Point[] | undefined, l: { source: string; price: number }, today: string): Odd {
  const past = pastLows(points, today);
  const odd = past.length ? oddFrom(l.price, median(past.map((p) => p.min))) : null;
  if (!odd) return null;
  const backing = past.filter((p) => Math.abs(p.min - l.price) <= l.price * ABOUT && (odd === 'high' || p.source !== l.source));
  return backing.length >= MIN_POINTS ? null : odd;
}

/**
 * Every listing of a model gets the model's deal and lowest (the model's cheapest price against its history), so the
 * list file's columns, the model pages and the builder rows all read the same answer. `modelKey` is the category's.
 */
export function withDeals<L extends { source: string; price: number }>(
  listings: L[],
  modelKey: (l: L) => string,
  history: Record<string, Point[]>,
  imported: Imported,
  today: string,
): (L & DealFields)[] {
  const byModel = new Map<string, L[]>();
  for (const l of listings) {
    const k = modelKey(l);
    const g = byModel.get(k);
    if (g) g.push(l);
    else byModel.set(k, [l]);
  }
  const fields = new Map<string, DealFields>();
  for (const [key, group] of byModel) {
    const sorted = group.map((l) => l.price).sort((a, b) => a - b);
    const price = sorted[0];
    const shops = new Set(group.map((l) => l.source)).size;
    // A family key mixes makers: a lone listing far under the family's middle price is a different product, not a drop.
    const past = pastLows(history[key], today);
    const usual = past.length ? median(past.map((p) => p.min)) : null;
    if (usual != null && price > usual * USUAL_HIGH) {
      fields.set(key, { highRef: Math.round(usual * 100) / 100 });
      continue; // far above usual: neither a deal nor a low, even when the last 30 days were dearer still
    }
    const cheapest = group.find((l) => l.price === price)!;
    if (usual != null && group.length <= MIN_PEERS && oddAgainstPast(history[key], cheapest, today) === 'low' && !confirmedLow(cheapest, group)) {
      fields.set(key, { lowRef: usual });
      continue; // as likely a wrong price as a real one: neither a deal nor a low
    }
    if (group.length >= 5 && price < sorted[Math.floor(sorted.length / 2)] * OUTLIER_SHARE) continue;
    const deal = dealOf(history[key], price, shops, today);
    const lowest = lowestOf(history[key], imported[key], price, today);
    const alone = !!deal && !(sorted[1] <= price * NEXT_OFFER_MAX);
    if (deal || lowest) fields.set(key, { ...(deal && { dealPct: deal.pct, dealRef: deal.reference }), ...(alone && { dealAlone: true }), ...(lowest && { lowestSince: lowest.since }) });
  }
  return listings.map((l) => {
    const f = fields.get(modelKey(l));
    return f && !(f.lowRef != null && l.price >= f.lowRef * PEER_LOW) ? { ...l, ...f } : l;
  });
}
