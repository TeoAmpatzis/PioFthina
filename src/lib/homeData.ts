import type { Res } from '../engine/data/tiers';
import type { BuilderUseKey, Category, SourceName } from '../types';
import { loadVersioned } from './manifest';
import type { Slot } from './slots';

export interface HomeDeal {
  href: string;
  cat: Category;
  name: string;
  date: string;
  checkedAt: string;
  price: number;
  median: number;
  percent: number;
  /** Trusted daily lows in the 30 days before today (the deal rule's reference window, deals.ts). */
  n: number;
  /** The 30-day line: daily lows up to today, oldest first, in cents-rounded euros (at most 30). */
  pts: number[];
  /** Photo path "<cat>/<id>" (images.storedImage), null for the category drawing. */
  img: string | null;
}
export interface HomeBuild {
  /** G3: one ready build per use (src/lib/homeFile.ts READY), not four gaming budgets. */
  use: BuilderUseKey;
  available: boolean;
  parts: Partial<Record<Slot, string>>;
  /** The card's one-line summary, e.g. ["Ryzen 5 9600X", "RTX 5060 8GB", "16GB DDR5", "1TB"]. */
  short: string[];
  /** Gaming builds: the card whose tier the tag shows (TierLabel); null for the other uses. */
  tier: { chip: string; vram?: number; res: Res } | null;
  /** The parts' prices added up, without shipping (the page says so). */
  total: number | null;
  href: string;
}
/** «Τρία εργαλεία»: one real product (decision 16), its 30-day line and its cheapest offer per source. */
export interface HomeDemo {
  href: string;
  name: string;
  price: number;
  /** The cheapest listing's day and check time: `low` is shown only while dealIsFresh holds. */
  date: string;
  checkedAt: string;
  /** All-time low today (lowestOf, as the list's badge). */
  low: boolean;
  pts: number[];
  /** Up to four sources in the shops table's order; shipping null = not known. */
  offers: { source: SourceName; price: number; shipping: number | null }[];
}
export interface HomeFile {
  builtAt: string;
  /** The oldest update among the sources that supply listings (the hero's «Ενημέρωση πριν από …»): never fresher than the data. */
  updatedAt: string;
  /**
   * count: listings (prices); models: models; isNew: published less than NEW_DAYS ago (registry `since`). A tile's
   * «έως −N%» is read from `deals` (the category's best one is always listed), so the freshness check applies to it.
   */
  categories: { id: Category; count: number; models: number; isNew: boolean }[];
  deals: HomeDeal[];
  builds: HomeBuild[];
  /** Short names of the auto.json keys (the hero stage's tags; the builder link's names). */
  keyLabels: Record<string, string>;
  demo: HomeDemo | null;
}

/** Rechecked when rendering: an old generated file must not retain a fresh discount claim. */
export function dealIsFresh(deal: Pick<HomeDeal, 'date' | 'checkedAt'>, now = Date.now()): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(deal.date)) return false;
  const day = Date.parse(`${deal.date}T00:00:00Z`);
  const checked = Date.parse(deal.checkedAt);
  if (!Number.isFinite(day) || new Date(day).toISOString().slice(0, 10) !== deal.date || !Number.isFinite(checked)) return false;
  const today = Math.floor(now / 864e5) * 864e5;
  return day <= today && day >= today - 864e5 && checked <= now && now - checked <= 864e5;
}

let pending: Promise<HomeFile> | undefined;
/** Small post-paint feed. Failed requests are forgotten so Retry performs a real new request. */
export function loadHome(): Promise<HomeFile> {
  pending ??= loadVersioned(
    (v) => `/data/home.json${v ? `?v=${v}` : ''}`,
    async (url) => {
      const r = await fetch(url);
      if (!r.ok) throw new Error(`home.json: HTTP ${r.status}`);
      return r.json() as Promise<HomeFile>;
    },
  ).catch((error: unknown) => { pending = undefined; throw error; });
  return pending;
}
