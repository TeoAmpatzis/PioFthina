// tests/unit/finder.test.ts — the home page's laptop presets keep what their text promises (D11)
import { expect, it } from 'vitest';
import { CATEGORIES } from '../../src/lib/categories';
import { decodeFilters } from '../../src/lib/filterUrl';
import { FINDER } from '../../src/shell/home/texts';

it('every laptop preset opens the cheapest first («με τις χαμηλότερες τιμές») and sets no price limit', () => {
  for (const { query } of FINDER) {
    const f = decodeFilters(new URLSearchParams(query), CATEGORIES.laptops);
    expect(f.sort, query).toBe('price-asc');
    expect(f.maxPrice, query).toBeNull();
  }
});
