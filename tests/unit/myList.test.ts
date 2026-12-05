import { describe, expect, it, vi } from 'vitest';
import { addItems, allFresh, LIST_MAX, readList, restoreItem, toggleItem } from '../../src/lib/myList';
import { parseShare, shareSearch } from '../../src/lib/myListShare';

const store = (v: string | null) => ({ getItem: () => v });

describe('allFresh', () => {
  const at = (savedAt: string) => ({ cat: 'gpu' as const, slug: 'x', savedAt, savedPrice: 1 });
  const now = Date.parse('2026-12-05T12:00:00Z');
  it('is true only when every item is under a day old', () => {
    expect(allFresh([at('2026-12-05T06:00:00Z')], now)).toBe(true);
    expect(allFresh([at('2026-12-05T06:00:00Z'), at('2026-12-03T06:00:00Z')], now)).toBe(false);
  });
});

describe('my list storage', () => {
  it('missing or broken data is an empty list', () => {
    expect(readList(store(null))).toEqual([]);
    expect(readList(store('{oops'))).toEqual([]);
    expect(readList(store('{"v":2,"items":[]}'))).toEqual([]);
    expect(readList(undefined)).toEqual([]);
  });
  it('reads a v1 list and drops malformed items', () => {
    const raw = JSON.stringify({ v: 1, items: [{ cat: 'gpu', slug: 'a', savedAt: '2026-11-18', savedPrice: 500 }, { cat: 'gpu' }] });
    expect(readList(store(raw))).toEqual([{ cat: 'gpu', slug: 'a', savedAt: '2026-11-18', savedPrice: 500 }]);
  });
  it('drops unknown categories, repeated products and anything past LIST_MAX', () => {
    const item = (cat: string, slug: string) => ({ cat, slug, savedAt: '2026-11-18', savedPrice: 1 });
    const many = Array.from({ length: LIST_MAX + 3 }, (_, i) => item('cpu', `c${i}`));
    expect(readList(store(JSON.stringify({ v: 1, items: [item('toaster', 'a'), item('gpu', 'a'), item('gpu', 'a')] })))).toEqual([item('gpu', 'a')]);
    expect(readList(store(JSON.stringify({ v: 1, items: many })))).toHaveLength(LIST_MAX);
  });
  it('the 51st heart is refused, never a silent eviction: the full list comes back as the same array', () => {
    let full: ReturnType<typeof toggleItem> = [];
    for (let i = 0; i < LIST_MAX; i++) full = toggleItem(full, { cat: 'cpu', slug: `c${i}`, savedPrice: 100 }, '2026-11-18');
    expect(full).toHaveLength(LIST_MAX);
    expect(toggleItem(full, { cat: 'cpu', slug: 'one-more', savedPrice: 100 }, '2026-11-19')).toBe(full);
    // a product already on the full list can still be taken off
    expect(toggleItem(full, { cat: 'cpu', slug: 'c3', savedPrice: 100 }, '2026-11-19')).toHaveLength(LIST_MAX - 1);
  });
  it('restoreItem (Undo) puts a removed item back at its place, and only once', () => {
    let l: ReturnType<typeof toggleItem> = [];
    for (const s of ['a', 'b', 'c']) l = toggleItem(l, { cat: 'cpu', slug: s, savedPrice: 100 }, '2026-11-18'); // c, b, a
    const b = l[1];
    const without = l.filter((i) => i !== b);
    expect(restoreItem(without, b, 1).map((i) => i.slug)).toEqual(['c', 'b', 'a']);
    expect(restoreItem(l, b, 1)).toBe(l);
    expect(restoreItem(without, b, 99).map((i) => i.slug)).toEqual(['c', 'a', 'b']);
  });
  it('toggle adds first, removes when present, never goes past LIST_MAX', () => {
    const one = toggleItem([], { cat: 'gpu', slug: 'a', savedPrice: 500 }, '2026-11-18');
    expect(one).toHaveLength(1);
    expect(toggleItem(one, { cat: 'gpu', slug: 'a', savedPrice: 480 }, '2026-11-19')).toEqual([]);
    let many = one;
    for (let i = 0; i < LIST_MAX + 5; i++) many = toggleItem(many, { cat: 'cpu', slug: `c${i}`, savedPrice: 100 }, '2026-11-18');
    expect(many).toHaveLength(LIST_MAX);
    expect(many[0].slug).toBe(`c${LIST_MAX - 2}`); // the later ones were refused
  });
  it('addItems only adds: a saved item, or a repeat inside the batch, is skipped and never removed', () => {
    const saved = toggleItem([], { cat: 'gpu', slug: 'a', savedPrice: 500 }, '2026-11-18');
    // a shared slug that moved by alias lands on a slug already saved, and two shared slugs land on one model
    const out = addItems(saved, [{ cat: 'gpu', slug: 'a', savedPrice: 400 }, { cat: 'gpu', slug: 'b', savedPrice: 300 }, { cat: 'gpu', slug: 'b', savedPrice: 300 }, { cat: 'cpu', slug: 'a', savedPrice: 200 }], '2026-11-19');
    expect(out.map((i) => `${i.cat}/${i.slug}`)).toEqual(['gpu/b', 'cpu/a', 'gpu/a']); // the first of the link first, then the older ones
    expect(out[2]).toEqual(saved[0]); // untouched: same date, same saved price
    expect(addItems(saved, [{ cat: 'gpu', slug: 'a', savedPrice: 1 }], '2026-11-19')).toEqual(saved);
  });
  it('addItems stops at LIST_MAX without dropping a saved item', () => {
    let full: ReturnType<typeof toggleItem> = [];
    for (let i = 0; i < LIST_MAX - 2; i++) full = toggleItem(full, { cat: 'cpu', slug: `c${i}`, savedPrice: 100 }, '2026-11-18');
    const out = addItems(full, [1, 2, 3, 4].map((n) => ({ cat: 'gpu' as const, slug: `g${n}`, savedPrice: 100 })), '2026-11-19');
    expect(out).toHaveLength(LIST_MAX);
    expect(out.slice(0, 2).map((i) => i.slug)).toEqual(['g1', 'g2']);
    expect(full.every((f) => out.includes(f))).toBe(true);
    expect(addItems(out, [{ cat: 'gpu', slug: 'g9', savedPrice: 1 }], '2026-11-19')).toEqual(out);
  });
});

describe('my list share link', () => {
  const refs = [{ cat: 'gpu' as const, slug: 'rtx-5070-12gb' }, { cat: 'cpu' as const, slug: 'core-i5-14600k+' }];
  it('round-trips and keeps the readable form', () => {
    const q = shareSearch(refs);
    expect(q.startsWith('?items=gpu:rtx-5070-12gb,cpu:core-i5-14600k')).toBe(true);
    expect(parseShare(q)).toEqual(refs);
    expect(shareSearch([])).toBe('');
  });
  it('no items is undefined, no valid entry is null, bad and repeated entries are skipped', () => {
    expect(parseShare('')).toBeUndefined();
    expect(parseShare('?items=toaster:a')).toBeNull();
    expect(parseShare('?items=gpu:a&items=gpu:b')).toBeNull();
    expect(parseShare('?items=gpu:a:bd1:skroutz:1')).toBeNull();
    expect(parseShare('?items=')).toBeNull();
    expect(parseShare('?items=gpu:a,gpu:a,toaster:b,cpu:c')).toEqual([{ cat: 'gpu', slug: 'a' }, { cat: 'cpu', slug: 'c' }]);
  });
  it('a link longer than the cap keeps the first LIST_MAX', () => {
    const q = `?items=${Array.from({ length: LIST_MAX + 5 }, (_, i) => `gpu:p${i}`).join(',')}`;
    expect(parseShare(q)).toHaveLength(LIST_MAX);
  });
});

describe('Undo of a removal on the list keeps what was saved', () => {
  it('the removed product comes back with its own savedPrice and date, at its place, not the price of the day it came back', async () => {
    vi.resetModules();
    const data: Record<string, string> = {
      'pfList:v1': JSON.stringify({ v: 1, items: [
        { cat: 'gpu', slug: 'a', savedAt: '2026-10-01', savedPrice: 321.5 },
        { cat: 'gpu', slug: 'b', savedAt: '2026-10-02', savedPrice: 410 },
        { cat: 'gpu', slug: 'c', savedAt: '2026-10-03', savedPrice: 99 },
      ] }),
    };
    vi.stubGlobal('localStorage', { getItem: (k: string) => data[k] ?? null, setItem: (k: string, v: string) => void (data[k] = v), removeItem: () => {} });
    const m = await import('../../src/lib/myList');
    const b = m.currentList()[1];
    const undo = m.removeWithUndo(b);
    expect(m.currentList().map((i) => i.slug)).toEqual(['a', 'c']);
    m.toggleList({ cat: 'gpu', slug: 'd', savedPrice: 1 }); // something else changed in between
    undo();
    expect(m.currentList().map((i) => i.slug)).toEqual(['d', 'b', 'a', 'c']); // back at its old index
    const back = m.currentList().find((i) => i.slug === 'b')!;
    expect(back).toEqual({ cat: 'gpu', slug: 'b', savedAt: '2026-10-02', savedPrice: 410 });
    expect(JSON.parse(data['pfList:v1']).items.find((i: { slug: string }) => i.slug === 'b').savedPrice).toBe(410);
    vi.unstubAllGlobals();
  });
});
