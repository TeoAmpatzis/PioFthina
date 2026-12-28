// tests/unit/finder.test.ts — the home page's laptop presets keep what their text promises (D11)
import { expect, it } from 'vitest';
import { CATEGORIES } from '../../src/lib/categories';
import { laptopCpuFamily } from '../../src/lib/categoryRules';
import { decodeFilters, slug } from '../../src/lib/filterUrl';
import { FINDER } from '../../src/shell/home/texts';

it('every laptop preset opens the cheapest first («με τις χαμηλότερες τιμές»); a price limit only where the text says it', () => {
  for (const { query, line } of FINDER) {
    const f = decodeFilters(new URLSearchParams(query), CATEGORIES.laptops);
    expect(f.sort, query).toBe('price-asc');
    expect(f.maxPrice, query).toBe(Number((line as { el: string }).el.match(/Έως (\d+) €/)?.[1] ?? 0) || null);
  }
});

it('everyday use names processor families the laptops filter has, without Celeron and N-series', () => {
  const cpu = decodeFilters(new URLSearchParams(FINDER[0].query), CATEGORIES.laptops).extra.cpu.split(',');
  const known = ['core 3 304', 'core 5 120u', 'core 7 150u', 'i3 1315u', 'i5 1334u', 'i7 1355u', 'ultra 5 325', 'ultra 7 355', 'ryzen 3 30', 'ryzen 5 40', 'ryzen 7 250', 'ryzen ai 350'];
  expect(cpu.sort()).toEqual(known.map((c) => slug(laptopCpuFamily(c)!)).sort());
  expect(cpu).not.toContain(slug(laptopCpuFamily('n4500')!));
});
