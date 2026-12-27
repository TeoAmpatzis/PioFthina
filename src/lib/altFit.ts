// What must stay the same for a product to take another's place on its page (D20), where one key can't say it (the
// socket, board size, drive type… buckets are derive.ts CHEAPER_KIND / SAME_KIND). It only orders the alternatives
// (pickAlternatives): one that doesn't match, or doesn't state it (null), comes after those that do.
import type { BaseListing, Category, CoolerListing, MoboListing, MonitorListing, MouseListing, MousepadListing } from '../types';
import { moboMemory } from './builderData';
import { mouseConnection } from './categoryRules';
import { mostCommon, type Model } from './data';

interface Fit {
  of: (m: Model<BaseListing>) => unknown;
  same: (a: never, b: never) => boolean;
}
const fit = <L extends BaseListing, T>(of: (stated: <V>(get: (l: L) => V | null | undefined) => V | null) => T | null, same: (a: T, b: T) => boolean): Fit => ({
  of: (m) => of((get) => mostCommon((m.listings as unknown as L[]).map(get))),
  same,
});
const close = (a: number, b: number, by: number) => Math.max(a, b) <= Math.min(a, b) * (1 + by);

const FITS: Partial<Record<Category, Fit>> = {
  // Another memory type also needs new memory.
  mobo: { of: (m) => moboMemory(m as Model<MoboListing>), same: (a, b) => a === b },
  cooler: fit<CoolerListing, string[]>(
    (stated) => stated((l) => l.sockets)?.split(',').filter(Boolean) ?? null,
    (a, b) => a.some((s) => b.includes(s)),
  ),
  // About the same diagonal (24" for 23.8", not 27"), wide for wide, and up to 120 Hz (work, films) or above (games).
  monitor: fit<MonitorListing, { inch: number; wide: boolean | null; fast: boolean }>(
    (stated) => {
      const inch = stated((l) => l.size ?? l.pgSize);
      const hz = stated((l) => l.hz ?? l.pgHz);
      const [w, h] = [stated((l) => l.width ?? l.pgWidth), stated((l) => l.height ?? l.pgHeight)];
      return inch && hz ? { inch, wide: w && h ? w / h > 2 : null, fast: hz > 120 } : null;
    },
    (a, b) => close(a.inch, b.inch, 0.1) && a.wide === b.wide && a.fast === b.fast,
  ),
  // A mouse that works both ways replaces a wireless one.
  mouse: fit<MouseListing, boolean>(
    (stated) => {
      const c = stated(mouseConnection);
      return c && c === 'wired';
    },
    (a, b) => a === b,
  ),
  mousepad: fit<MousepadListing, { mm: number | null; size: string | null }>(
    (stated) => {
      const [mm, size] = [stated((l) => l.widthMm), stated((l) => l.size)];
      return mm || size ? { mm, size } : null;
    },
    (a, b) => (a.mm && b.mm ? close(a.mm, b.mm, 0.15) : a.size != null && a.size === b.size),
  ),
};

/** What `fits` compares, read once per model; `undefined` = the category has no such rule, null = not stated. */
export const fitOf = (cat: Category, m: Model<BaseListing>): unknown => FITS[cat]?.of(m);

/** Whether a model can take the other's place (both from `fitOf` of one category). */
export const fits = (cat: Category, a: unknown, b: unknown): boolean => {
  const rule = FITS[cat];
  return !rule || (a != null && b != null && rule.same(a as never, b as never));
};
