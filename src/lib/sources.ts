import type { SourceName } from '../types';

/** Label and badge colours per source; the colours are design tokens (src/index.css: --<source>-bg/-fg). */
export const SOURCES: Record<SourceName, { label: string; badge: string }> = {
  skroutz: { label: 'Skroutz', badge: 'bg-skroutz-bg text-skroutz-fg' },
  bestprice: { label: 'BestPrice', badge: 'bg-bestprice-bg text-bestprice-fg' },
  // A shop, not an aggregator: its listings are its own products and prices.
  eshop: { label: 'e-shop.gr', badge: 'bg-eshop-bg text-eshop-fg' },
  shopflix: { label: 'Shopflix', badge: 'bg-shopflix-bg text-shopflix-fg' },
  powerpc: { label: 'PowerPC.gr', badge: 'bg-powerpc-bg text-powerpc-fg' },
  plaisio: { label: 'Plaisio', badge: 'bg-plaisio-bg text-plaisio-fg' },
  kotsovolos: { label: 'Kotsovolos', badge: 'bg-kotsovolos-bg text-kotsovolos-fg' },
};

/** Shops that sell their own products (no "via" an aggregator): the offer line shows just the shop. */
export const DIRECT_SHOPS: readonly SourceName[] = ['eshop', 'powerpc', 'plaisio', 'kotsovolos'];

export const SOURCE_NAMES = Object.keys(SOURCES) as SourceName[];
