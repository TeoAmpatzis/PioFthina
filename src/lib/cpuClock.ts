// Clock speed of a processor. The shops' data has no clock field, but their titles state it ("AMD Ryzen 7 5700X Tray 3.40GHz",
// "Core i5-12400F 2.5 GHz"), so it is read from the titles of a model's listings (like threads, src/lib/cpuThreads.ts).
// Titles state the base clock, some the boost: the spec shows what they state (a range when they differ).

const GHZ = /(?<![\d.,])(\d{1,2}(?:[.,]\d{1,3})?)\s*GHz\b/i;

/** GHz a title states ("3.50GHz", "3,5 GHz"), or null; values outside 0.8–6.5 GHz are not clocks. */
export function titleClockGhz(title: string): number | null {
  const m = GHZ.exec(title);
  if (!m) return null;
  const v = Number(m[1].replace(',', '.'));
  return v >= 0.8 && v <= 6.5 ? v : null;
}

/** The clocks the titles of a model's listings state, [lowest, highest] (equal when they agree); null when no title states one.
 *  Intel hybrids are listed with E-core, P-core and boost clocks, so disagreeing titles give a range, never a guess. */
export function cpuClockGhz(titles: string[]): [number, number] | null {
  const v = titles.map(titleClockGhz).filter((x): x is number => x != null);
  return v.length ? [Math.min(...v), Math.max(...v)] : null;
}
