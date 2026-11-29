import { describe, expect, it } from 'vitest';
import { readRecent, RECENT_KEY, RECENT_MAX, withVisit, type RecentItem } from '../../src/lib/recent';

const item = (slug: string): RecentItem => ({ cat: 'gpu', slug, name: slug.toUpperCase(), at: '2026-11-22' });
const stored = (value: string | null) => ({ getItem: (k: string) => (k === RECENT_KEY ? value : null) });

describe('recently viewed (pfRecent:v1)', () => {
  it('puts the newest first, moves a repeat visit up and keeps at most RECENT_MAX', () => {
    let items: RecentItem[] = [];
    for (let i = 0; i < RECENT_MAX + 2; i++) items = withVisit(items, item(`p${i}`));
    expect(items).toHaveLength(RECENT_MAX);
    expect(items[0].slug).toBe(`p${RECENT_MAX + 1}`);
    expect(withVisit(items, item('p5')).map((i) => i.slug).filter((s) => s === 'p5')).toHaveLength(1);
    expect(withVisit(items, item('p5'))[0].slug).toBe('p5');
  });

  it('reads only its own format: anything else, a broken value or an unknown category is an empty list or dropped', () => {
    expect(readRecent(stored(JSON.stringify({ v: 1, items: [item('a')] })))).toEqual([item('a')]);
    for (const bad of [null, 'garbage', '[]', JSON.stringify({ v: 2, items: [item('a')] })]) expect(readRecent(stored(bad))).toEqual([]);
    expect(readRecent(stored(JSON.stringify({ v: 1, items: [item('a'), { ...item('b'), cat: 'toaster' }, { slug: 1 }] })))).toEqual([item('a')]);
    expect(readRecent(undefined)).toEqual([]);
  });
});
