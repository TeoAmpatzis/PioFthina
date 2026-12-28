// The guide's amounts for one part (D19), written into /data/builder/index.json at build time from the day's prices, so
// they follow the market: 10%, 25%, 50% and 75% of the offers worth proposing, rounded up (cheap accessories: 25% to 90%).
import type { BaseListing, Category, CpuListing, GpuListing, MoboListing, PsuListing, RamListing, StorageListing } from '../types';
import { CPU_RULES, GPU_RULES, MOBO_RULES, PSU_RULES, RAM_RULES } from './categoryRules';
import { FIT, GUIDE_PARTS, isFitPart, type GuidePart } from './guideAddress';

const STEPS = [0.1, 0.25, 0.5, 0.75];
/** Where thousands of offers cost a few euros: the lowest tenth of the mice is under 5 €. */
const HIGHER = [0.25, 0.5, 0.75, 0.9];
const CHEAP = new Set<GuidePart>(['fan', 'mouse', 'headphones', 'mousepad']);

/** Which offers count: not the parts for servers and laptops, nor sizes nobody would buy today (they pulled the amounts down). */
const WORTH: Partial<Record<GuidePart, (l: never) => boolean>> = {
  gpu: (l: GpuListing) => !GPU_RULES.isPro(l) && (l.vram ?? 0) >= 8,
  cpu: (l: CpuListing) => !CPU_RULES.isPro(l) && (FIT.cpu.values as readonly string[]).includes((l.socket ?? '').toLowerCase()),
  mobo: (l: MoboListing) => !MOBO_RULES.isPro(l),
  ram: (l: RamListing) => !RAM_RULES.isPro(l) && l.capacity >= 16,
  psu: (l: PsuListing) => !PSU_RULES.isPro(l),
  storage: (l: StorageListing) => l.tier === 'Consumer' && l.capacity >= 400,
};
/** A chip is one product many shops sell: each counts once, at its lowest price, or the popular dear ones would hide the entry level. */
const MODEL: Partial<Record<GuidePart, (l: never) => string>> = { gpu: GPU_RULES.modelKey, cpu: CPU_RULES.modelKey };

const roundUp = (p: number) => {
  const step = p < 50 ? 5 : p < 200 ? 10 : p < 1000 ? 50 : 100;
  return Math.ceil(p / step) * step;
};

/** Four rising amounts of some prices, or null when they are too few or too alike. */
export function amountsOf(prices: number[], steps = STEPS): number[] | null {
  const sorted = [...prices].sort((a, b) => a - b);
  if (sorted.length < 10) return null;
  const out = [...new Set(steps.map((q) => roundUp(sorted[Math.floor(q * (sorted.length - 1))])))];
  return out.length === steps.length ? out : null;
}

/** Per part ("ram") and per thing it must match ("ram:ddr5"); a missing key leaves the guide's own fixed amounts. */
export function partBudgets(all: Partial<Record<Category, { listings: BaseListing[] }>>): Record<string, number[]> {
  const out: Record<string, number[]> = {};
  for (const part of GUIDE_PARTS) {
    const worth = WORTH[part] as ((l: BaseListing) => boolean) | undefined;
    const model = MODEL[part] as ((l: BaseListing) => string) | undefined;
    const listings = (all[part]?.listings ?? []).filter((l) => !worth || worth(l));
    const put = (key: string, ls: BaseListing[]) => {
      const lows = new Map<string, number>();
      for (const l of ls) {
        const k = model ? model(l) : l.id;
        lows.set(k, Math.min(lows.get(k) ?? Infinity, l.price));
      }
      const amounts = amountsOf([...lows.values()], CHEAP.has(part) ? HIGHER : STEPS);
      if (amounts) out[key] = amounts;
    };
    put(part, listings);
    if (!isFitPart(part)) continue;
    const { param, values, field = param } = FIT[part] as { param: string; values: readonly string[]; field?: string };
    for (const v of values) put(`${part}:${v}`, listings.filter((l) => String((l as unknown as Record<string, unknown>)[field] ?? '').toLowerCase().split(',').includes(v)));
  }
  return out;
}
