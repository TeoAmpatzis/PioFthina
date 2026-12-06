import { describe, expect, it } from 'vitest';
import { merchantName, shortAgo, timeAgo } from '../../src/lib/format';
import { oldestUpdatedAt, sourceUpdatedAt } from '../../src/lib/manifest';

// The one freshness rule: a source's age is its OLDEST read across the categories; the page's age is the oldest source.
const m = {
  cats: {
    gpu: { sources: { skroutz: { updatedAt: '2026-12-05T10:00:00Z' }, bestprice: { updatedAt: '2026-12-05T06:00:00Z' }, eshop: { updatedAt: '2026-10-01T00:00:00Z', count: 0 } } },
    cpu: { sources: { skroutz: { updatedAt: '2026-12-05T04:00:00Z' }, bestprice: { updatedAt: null } } },
    ram: {},
  },
} as unknown as Parameters<typeof sourceUpdatedAt>[0];

describe('sourceUpdatedAt', () => {
  it('takes the oldest read of a source across the categories, or in one category', () => {
    expect(sourceUpdatedAt(m, 'skroutz')).toBe('2026-12-05T04:00:00Z');
    expect(sourceUpdatedAt(m, 'skroutz', 'gpu')).toBe('2026-12-05T10:00:00Z');
  });
  it('ignores a missing time, a source with no listings (count 0) and a source nobody read', () => {
    expect(sourceUpdatedAt(m, 'bestprice')).toBe('2026-12-05T06:00:00Z');
    expect(sourceUpdatedAt(m, 'eshop')).toBeNull();
    expect(sourceUpdatedAt(m, 'shopflix')).toBeNull();
    expect(sourceUpdatedAt(m, 'skroutz', 'ram')).toBeNull();
  });
  it('gives the page the oldest source, so the hero and the footer agree', () => {
    expect(oldestUpdatedAt(m)).toBe('2026-12-05T04:00:00Z');
    expect(oldestUpdatedAt({ cats: {} })).toBeNull();
  });
});

describe('merchantName', () => {
  it('shows one spelling for the shops the sources write two ways', () => {
    for (const v of ['Allaboutoffice', 'All About Office', 'ALL-ABOUT-OFFICE']) expect(merchantName(v)).toBe('All About Office');
    expect(merchantName('Mg Manager')).toBe(merchantName('MG Manager'));
  });
  it('leaves other names (and Greek ones) as they are', () => {
    expect(merchantName('Plaisio')).toBe('Plaisio');
    expect(merchantName('Κωτσόβολος')).toBe('Κωτσόβολος');
    expect(merchantName('constructor')).toBe('constructor');
  });
});

describe('age wording', () => {
  const at = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();
  it('rounds the same in the long and the compact form, never into the future', () => {
    for (const h of [0.4, 4, 15.4, 15.6, 47, 72]) {
      const n = (shortAgo(at(h), 'en').match(/\d+/) ?? [''])[0];
      expect(timeAgo(at(h), 'en')).toContain(h < 1 ? '' : n);
    }
    expect(timeAgo(at(-1), 'en')).toBe('this minute');
  });
});
