// The mega menu's quick links (src/shell/MegaMenu.tsx QUICK) are hand-written so the shell never loads the category configs;
// this keeps them equal to what the category page itself writes and shows.
import { describe, expect, it } from 'vitest';
import { CATEGORIES, groupName } from '../../src/lib/categories';
import { decodeFilters, encodeFilters } from '../../src/lib/filterUrl';
import { tr } from '../../src/lib/i18n';
import { QUICK } from '../../src/shell/MegaMenu';
import type { Category } from '../../src/types';

describe('mega menu quick links', () => {
  for (const [cat, links] of Object.entries(QUICK) as [Category, NonNullable<(typeof QUICK)[Category]>][]) {
    it(`${cat}: each link is one pill group of the category page, named as the page names it`, () => {
      const cfg = CATEGORIES[cat] as Parameters<typeof decodeFilters>[1];
      expect(links.length).toBeGreaterThan(0);
      expect(links.length).toBeLessThanOrEqual(3);
      for (const l of links) {
        expect(cfg.groups).toContain(l.g);
        const f = decodeFilters(new URLSearchParams(l.q), cfg);
        expect(f.groups).toEqual([l.g]);
        expect(encodeFilters(f, cfg)).toBe(l.q);
        for (const lang of ['el', 'en'] as const) expect(tr(lang, l.label)).toBe(groupName(l.g, lang));
      }
    });
  }
});
