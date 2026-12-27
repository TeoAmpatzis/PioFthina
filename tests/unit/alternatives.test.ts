// lib/alternatives.ts (R2): the product page's three groups out of one pool.
import { describe, expect, it } from 'vitest';
import { ALT_PER_GROUP, pickAlternatives, type AltCandidate } from '../../src/lib/alternatives';

const c = (key: string, price: number, extra: Partial<AltCandidate> = {}): AltCandidate => ({ key, price, rec: 0, value: null, strength: null, ...extra });

describe('pickAlternatives', () => {
  const self = c('self', 100, { strength: 5 });

  it('splits the pool by price: cheaper ≤ −5 %, similar −5 %…+12 %, stronger only with a higher tier ≤ +60 %', () => {
    const pool = [
      self,
      c('a', 94, { rec: 1 }), // cheaper
      c('b', 96), // similar (inside −5 %)
      c('c', 112), // similar (edge)
      c('d', 130, { strength: 6 }), // stronger
      c('e', 130, { strength: 5 }), // same tier: none
      c('f', 170, { strength: 9 }), // too dear
      c('g', 30), // too cheap (< 35 %)
    ];
    const got = pickAlternatives(self, pool).map((x) => `${x.kind}:${x.item.key}`);
    expect(got).toEqual(['cheaper:a', 'similar:b', 'similar:c', 'stronger:d']);
  });

  it('orders cheaper by the Recommended score, similar by value, stronger by price; at most ALT_PER_GROUP each', () => {
    const pool = [self, ...Array.from({ length: 7 }, (_, i) => c(`x${i}`, 50 + i, { rec: i })), c('v1', 101, { value: 1 }), c('v2', 102, { value: 3 }), c('s2', 150, { strength: 7 }), c('s1', 120, { strength: 6 })];
    const got = pickAlternatives(self, pool);
    const keys = (k: string) => got.filter((x) => x.kind === k).map((x) => x.item.key);
    expect(keys('cheaper')).toEqual(['x6', 'x5', 'x4', 'x3']);
    expect(keys('cheaper').length).toBe(ALT_PER_GROUP);
    expect(keys('similar')).toEqual(['v2', 'v1']);
    expect(keys('stronger')).toEqual(['s1', 's2']);
  });

  it('leaves out self and the skipped keys (its own size variants), and puts a model in one group only', () => {
    const pool = [self, c('var', 110), c('both', 105, { strength: 8 })];
    const got = pickAlternatives(self, pool, new Set(['var']));
    expect(got.map((x) => `${x.kind}:${x.item.key}`)).toEqual(['similar:both']);
  });

  it('D20: those that fit come first in each group, the others fill it: never fewer than without the rule', () => {
    const pool = [self, ...Array.from({ length: 6 }, (_, i) => c(`x${i}`, 50 + i, { rec: i })), c('v1', 101, { value: 1 }), c('v2', 102, { value: 3 })];
    const fits = (o: AltCandidate) => ['x0', 'x2', 'v1'].includes(o.key);
    expect(pickAlternatives(self, pool, undefined, fits).map((x) => `${x.kind}:${x.item.key}`)).toEqual([
      'cheaper:x2', 'cheaper:x0', 'cheaper:x5', 'cheaper:x4', 'similar:v1', 'similar:v2',
    ]);
    expect(pickAlternatives(self, pool, undefined, () => false)).toEqual(pickAlternatives(self, pool));
  });

  it('no strength (a category without tiers, or a chip without one): no stronger group', () => {
    const pool = [c('me', 100), c('up', 120, { strength: 9 })];
    expect(pickAlternatives(pool[0], pool)).toEqual([]);
  });
});
