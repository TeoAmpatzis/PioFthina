import { describe, expect, it } from 'vitest';
import { exportList, LIST_MAX, mergeItems, parseListFile, type ListItem } from '../../src/lib/myList';

const it1 = (slug: string, savedAt: string, savedPrice = 100): ListItem => ({ cat: 'gpu', slug, savedAt, savedPrice });

describe('exportList / parseListFile', () => {
  it('a file written by exportList reads back as the same items, with dates and prices', () => {
    const items = [it1('a', '2026-12-10', 499.9), { cat: 'cpu' as const, slug: 'b', savedAt: '2026-11-02', savedPrice: 210 }];
    const text = exportList(items, '2026-12-12');
    expect(JSON.parse(text)).toMatchObject({ app: 'PioFthina', v: 1, exported: '2026-12-12' });
    expect(parseListFile(text)).toEqual(items);
  });
  it('is nothing for text that is not a list, a wrong version, or a list with no usable item', () => {
    expect(parseListFile('{oops')).toBeNull();
    expect(parseListFile('{"v":2,"items":[]}')).toBeNull();
    expect(parseListFile('{"v":1,"items":[]}')).toBeNull();
    expect(parseListFile(JSON.stringify({ v: 1, items: [{ cat: 'nope', slug: 'a', savedAt: '2026-12-01', savedPrice: 1 }] }))).toBeNull();
  });
  it('an item saved with a full timestamp round-trips, as the store accepts one', () => {
    const items = [it1('a', '2026-12-05T06:00:00Z', 10)];
    expect(parseListFile(exportList(items, '2026-12-12'))).toEqual(items);
  });
  it('drops an item whose date is not a date, so the "since you saved it" text never reads garbage', () => {
    const text = JSON.stringify({ v: 1, items: [it1('a', 'yesterday'), it1('b', '2026-12-01')] });
    expect(parseListFile(text)).toEqual([it1('b', '2026-12-01')]);
  });
});

describe('mergeItems', () => {
  it("keeps the file's date and price, unlike addItems", () => {
    const { next, added } = mergeItems([], [it1('a', '2026-10-01', 321)]);
    expect(next).toEqual([it1('a', '2026-10-01', 321)]);
    expect(added).toBe(1);
  });
  it('an item already on the list keeps the local copy and is counted as already there', () => {
    const local = it1('a', '2026-12-10', 90);
    const { next, added, already } = mergeItems([local], [it1('a', '2026-10-01', 321), it1('b', '2026-10-02')]);
    expect(next.find((i) => i.slug === 'a')).toEqual(local);
    expect([added, already]).toEqual([1, 1]);
  });
  it('places imported items by date, newest first, so an old import does not land above today', () => {
    const { next } = mergeItems([it1('today', '2026-12-12'), it1('mid', '2026-11-20')], [it1('old', '2026-09-01'), it1('newer', '2026-12-01')]);
    expect(next.map((i) => i.slug)).toEqual(['today', 'newer', 'mid', 'old']);
  });
  it('fills only the room left, newest of the file first, never pushes a saved item out, and counts the rest', () => {
    const local = Array.from({ length: LIST_MAX - 2 }, (_, k) => it1(`l${k}`, '2026-12-01'));
    const file = [it1('x', '2026-01-01'), it1('y', '2026-06-01'), it1('z', '2026-03-01')];
    const { next, added, noRoom } = mergeItems(local, file);
    expect(next).toHaveLength(LIST_MAX);
    expect(local.every((l) => next.includes(l))).toBe(true);
    expect(next.map((i) => i.slug)).toContain('y');
    expect(next.map((i) => i.slug)).toContain('z');
    expect(next.map((i) => i.slug)).not.toContain('x');
    expect([added, noRoom]).toEqual([2, 1]);
  });
  it('a repeat inside the file counts once', () => {
    const { next, added } = mergeItems([], [it1('a', '2026-10-01'), it1('a', '2026-10-02')]);
    expect(next).toHaveLength(1);
    expect(added).toBe(1);
  });
});
