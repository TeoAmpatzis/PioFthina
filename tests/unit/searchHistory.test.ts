import { describe, expect, it } from 'vitest';
import { completions, readSearches, SEARCHES_KEY, SEARCHES_MAX, withoutSearch, withSearch } from '../../src/lib/searchHistory';

const store = (v: string | null) => ({ getItem: () => v });

describe('recent searches (pfSearches:v1)', () => {
  it('missing, broken or other-version storage is an empty list; bad items are dropped', () => {
    expect(readSearches(store(null))).toEqual([]);
    expect(readSearches(store('{oops'))).toEqual([]);
    expect(readSearches(store('{"v":2,"items":["a"]}'))).toEqual([]);
    expect(readSearches(undefined)).toEqual([]);
    expect(readSearches(store(JSON.stringify({ v: 1, items: ['rtx 5060', 3, '', '  ', null, 'ryzen'] })))).toEqual(['rtx 5060', 'ryzen']);
    expect(SEARCHES_KEY).toBe('pfSearches:v1');
  });
  it('a new search goes first, spaces collapse, a repeat (any case, accents) moves up instead of adding a copy', () => {
    expect(withSearch(['b', 'a'], '  rtx   5060 ')).toEqual(['rtx 5060', 'b', 'a']);
    expect(withSearch(['rtx 5060', 'b'], 'B')).toEqual(['B', 'rtx 5060']);
    expect(withSearch(['Ποντίκι'], 'ποντικι')).toEqual(['ποντικι']);
  });
  it('keeps at most 8, each at most 80 characters, and ignores an empty query', () => {
    const many = Array.from({ length: 12 }, (_, i) => `q${i}`).reduce<string[]>((acc, q) => withSearch(acc, q), []);
    expect(many).toHaveLength(SEARCHES_MAX);
    expect(many[0]).toBe('q11');
    expect(withSearch([], 'x'.repeat(200))[0]).toHaveLength(80);
    expect(withSearch(['a'], '   ')).toEqual(['a']);
  });
  it('removes one search, by the same folding', () => {
    expect(withoutSearch(['a', 'B', 'c'], 'b')).toEqual(['a', 'c']);
  });
});

describe('completions of the last word', () => {
  const names = ['AMD Ryzen 7 9800X3D Box', 'AMD Ryzen 7 9700X Tray', 'AMD Ryzen 7 9800X3D Tray', 'AMD Ryzen 9 9950X3D', 'Intel Core i7-14700K'];
  it('finishes the last typed word from the hit names, in hit order, without repeats', () => {
    expect(completions('ryzen 7 98', names)).toEqual(['ryzen 7 9800x3d']);
    expect(completions('ryzen 7 9', names)).toEqual(['ryzen 7 9800x3d', 'ryzen 7 9700x', 'ryzen 7 9950x3d']);
  });
  it('keeps the earlier words as typed, offers nothing for a finished word, an empty query or no match, and at most 4', () => {
    expect(completions('AMD ry', names)).toEqual(['AMD ryzen']);
    expect(completions('ryzen', names)).toEqual([]);
    expect(completions('', names)).toEqual([]);
    expect(completions('zzz', names)).toEqual([]);
    expect(completions('a', Array.from({ length: 9 }, (_, i) => `a${i}x`))).toHaveLength(4);
  });
});
