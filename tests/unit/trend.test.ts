import { describe, expect, it } from 'vitest';
import { categoryTrend, TREND_MIN_MODELS } from '../../src/lib/trend';

const day = '2026-11-22';
const series = (base: number, now: number) => [
  { d: '2026-10-15', min: base },
  { d: '2026-11-20', min: now },
];

describe('categoryTrend', () => {
  it('takes the median change of models with a price 30 days ago and counts dearer/cheaper ones', () => {
    const points: Record<string, { d: string; min: number }[]> = {};
    for (let i = 0; i < TREND_MIN_MODELS; i++) points[`m${i}`] = series(100, i < 6 ? 110 : i < 8 ? 100 : 95);
    points.fresh = [{ d: '2026-11-21', min: 50 }]; // no base: not counted
    const t = categoryTrend(points, day);
    expect(t.n).toBe(TREND_MIN_MODELS);
    expect(t.pct).toBe(10);
    expect(t.up).toBe(6);
    expect(t.down).toBe(2);
    expect(t.pts).toHaveLength(30);
    expect(t.pts[t.pts.length - 1]).toBe(10);
    expect(t.chg.m0).toBe(10);
    expect(t.chg.m6).toBe(0); // unchanged: 0 (a model with no base price has no key)
    expect(t.since).toBe('2026-10-15');
  });

  it('says nothing (pct null) with too few models, and ignores a base far older than 30 days', () => {
    const t = categoryTrend({ a: series(100, 120), old: [{ d: '2026-08-01', min: 10 }, { d: '2026-11-21', min: 20 }] }, day);
    expect(t.pct).toBeNull();
    expect(t.n).toBe(1);
    expect(t.pts).toEqual([]);
    expect(t.since).toBe('2026-08-01');
  });
});
