// The filter panel's price histogram (V4 R2): round-width bars over the bulk of the prices, so a few very dear offers
// (workstation cards, server parts) no longer squeeze every other offer into the first two bars.

/** A typed From above To (or the reverse) is two ends in the wrong boxes: swap them rather than filter to nothing. */
export const orderRange = (min: number | null, max: number | null): [number | null, number | null] =>
  min != null && max != null && min > max ? [max, min] : [min, max];

/**
 * A value typed in a From / To box: empty = no limit; below 0 becomes 0, and a From of 0 filters nothing so it is no limit;
 * above `cap` (a multiple of the slider's span, which stops at the 97th percentile, so dearer offers stay reachable) becomes `cap`.
 */
export const CAP_TIMES = 20;
export function typedBound(raw: string, end: 'min' | 'max', maxBound: number): number | null {
  const n = Number(raw);
  if (raw.trim() === '' || !Number.isFinite(n)) return null;
  const v = Math.min(Math.max(0, n), Math.max(1, maxBound) * CAP_TIMES);
  return end === 'min' && v === 0 ? null : v;
}

/** The slider and the number box of one end must not read the same to a screen reader. */
export const numberLabel = (label: string, lang: 'el' | 'en'): string => `${label}, ${lang === 'el' ? 'αριθμός' : 'number'}`;

/** A round bar width (1, 1.5, 2, 2.5, 3, 4, 5, 6, 7.5 or 8 × 10^k €) that gives `n` bars or a few fewer over the span. */
export function niceStep(span: number, n: number): number {
  const raw = Math.max(span, 1) / n;
  const k = 10 ** Math.floor(Math.log10(raw));
  return [1, 1.5, 2, 2.5, 3, 4, 5, 6, 7.5, 8, 10].map((m) => m * k).find((s) => s >= raw - 1e-9)!;
}

/**
 * Offers per bar: about `n` equal bars of a round width from `lo` to `hi` (the page passes about the 1st and 97th
 * percentile), the first bar also holding everything below and the last everything above. `edges` has one more entry
 * than `bars`.
 */
export function priceBins(prices: number[], lo: number, hi: number, n = 24): { edges: number[]; bars: number[] } {
  const step = niceStep(hi - lo, n);
  const start = Math.floor(lo / step) * step;
  const count = Math.max(1, Math.ceil((hi - start) / step - 1e-9));
  const edges = Array.from({ length: count + 1 }, (_, i) => Math.round((start + i * step) * 100) / 100);
  const bars = new Array<number>(count).fill(0);
  for (const p of prices) bars[Math.min(count - 1, Math.max(0, Math.floor((p - start) / step)))]++;
  return { edges, bars };
}

/** The histogram's and the price slider's span: about the 1st to the 97th percentile of the sorted prices, on round euros. */
export function priceSpan(sorted: number[]): [number, number] | undefined {
  if (!sorted.length) return undefined;
  const at = (q: number) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))];
  const lo = at(0.01);
  const hi = Math.max(at(0.97), lo + 10);
  const step = niceStep(hi - lo, 24);
  return [Math.floor(lo / step) * step, Math.ceil(hi / step) * step];
}
