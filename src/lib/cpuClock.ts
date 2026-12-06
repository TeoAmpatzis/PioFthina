// Clock speed of a processor. The shops' data has no clock field, but their titles state it ("AMD Ryzen 7 5700X Tray 3.40GHz",
// "Core i5-12400F 2.5 GHz"), so it is read from the titles of a model's listings (like threads, src/lib/cpuThreads.ts).
// Titles state the base clock (some shops the boost); the lowest value that most listings agree on wins, null when none state one.

const GHZ = /(?<![\d.,])(\d{1,2}(?:[.,]\d{1,3})?)\s*GHz\b/i;

/** GHz a title states ("3.50GHz", "3,5 GHz"), or null; values outside 0.8–6.5 GHz are not clocks. */
export function titleClockGhz(title: string): number | null {
  const m = GHZ.exec(title);
  if (!m) return null;
  const v = Number(m[1].replace(',', '.'));
  return v >= 0.8 && v <= 6.5 ? v : null;
}

/** The clock most listing titles state (ties: the lower one, the base clock); null when no title states one. */
export function cpuClockGhz(titles: string[]): number | null {
  const count = new Map<number, number>();
  for (const t of titles) {
    const v = titleClockGhz(t);
    if (v != null) count.set(v, (count.get(v) ?? 0) + 1);
  }
  let best: number | null = null;
  for (const [v, n] of count) if (best == null || n > count.get(best)! || (n === count.get(best) && v < best)) best = v;
  return best;
}
