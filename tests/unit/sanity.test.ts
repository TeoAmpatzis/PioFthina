// Suspect prices (design 2026-11-08 WS1): a listing far from the other listings of its own model is a probable
// wrong price. It must be flagged, the normal spread must not be, and a model with too few peers is never judged.
import { describe, expect, it } from 'vitest';
import { MIN_PEERS, oddFrom, PEER_HIGH, PEER_LOW, suspectListings } from '../../src/lib/sanity';

type L = { id: string; source: string; price: number; key: string };
const around = (key: string, centre: number, n: number): L[] =>
  Array.from({ length: n }, (_, i) => ({ id: `${key}-${i}`, source: 'skroutz', price: centre * (0.92 + (0.16 * i) / Math.max(1, n - 1)), key }));
const run = (ls: L[]) => suspectListings(ls, (l) => l.key);
const id = (l: L) => `${l.source}\u0000${l.id}`;

describe('suspect prices', () => {
  it('flags a PSU class priced far under its peers (850W Platinum at 28.66 among ~140)', () => {
    const odd: L = { id: 'fsp', source: 'bestprice', price: 28.66, key: '850W Platinum' };
    const s = run([...around('850W Platinum', 140, 80), odd]);
    expect(s.get(id(odd))).toMatchObject({ rule: 'low', price: 28.66 });
    expect(s.size).toBe(1);
  });

  it('flags a 1200W Platinum at 29.42 among ~200', () => {
    const odd: L = { id: 'ptm', source: 'bestprice', price: 29.42, key: '1200W Platinum' };
    expect(run([...around('1200W Platinum', 200, 100), odd]).get(id(odd))?.rule).toBe('low');
  });

  it('flags a RAM kit priced far over its peers (4 GB at 464.96 among ~30)', () => {
    const odd: L = { id: 'ram', source: 'shopflix', price: 464.96, key: 'DDR4 4GB (1x4GB)' };
    expect(run([...around('DDR4 4GB (1x4GB)', 30, 30), odd]).get(id(odd))?.rule).toBe('high');
  });

  it('never judges a model with fewer than MIN_PEERS other listings', () => {
    const odd: L = { id: 'x', source: 'skroutz', price: 1, key: 'rare' };
    expect(MIN_PEERS).toBe(3);
    expect(run([...around('rare', 100, MIN_PEERS - 1), odd]).size).toBe(0);
    expect(run([...around('rare', 100, MIN_PEERS), odd]).size).toBe(1);
  });

  it('keeps the limits at 25% and 5x of the peer median', () => {
    expect([PEER_LOW, PEER_HIGH]).toEqual([0.25, 5]);
    const peers = Array.from({ length: 10 }, (_, i) => ({ id: `p${i}`, source: 'skroutz', price: 100, key: 'm' }));
    const at = (price: number): L => ({ id: 't', source: 'skroutz', price, key: 'm' });
    expect(run([...peers, at(30)]).size).toBe(0);
    expect(run([...peers, at(24)]).size).toBe(1);
    expect(run([...peers, at(500)]).size).toBe(0);
    expect(run([...peers, at(501)]).size).toBe(1);
  });

  it('is deterministic and does not change its input', () => {
    const ls = [...around('a', 50, 12), { id: 'z', source: 'eshop', price: 5, key: 'a' }];
    const copy = JSON.stringify(ls);
    expect([...run(ls).keys()]).toEqual([...run(ls).keys()]);
    expect(JSON.stringify(ls)).toBe(copy);
  });
});

// QA A1 (2026-12-28): 2 or 3 listings are too few to judge each other, so the model's own history must agree.
describe('a model of 2 or 3 listings, judged with its history', () => {
  const small = (usual: number | null, ...prices: number[]) => {
    const ls = prices.map((price, i): L => ({ id: `${i}`, source: ['skroutz', 'bestprice', 'shopflix'][i], price, key: 'm' }));
    return [...suspectListings(ls, (l) => l.key, true, (_, l) => (usual == null ? null : oddFrom(l.price, usual))).values()].map((s) => [s.rule, s.price]);
  };
  it('flags the one far from both the others and the usual price', () => {
    expect(small(119.81, 126.9, 137.9, 21451.88)).toEqual([['high', 21451.88]]); // Antec CX60M
    expect(small(26.54, 34.1, 178.9)).toEqual([['high', 178.9]]); // Deepcool AG400
    expect(small(767.18, 96.12, 1459, 1531.95)).toEqual([['low', 96.12]]); // Xeon Gold 5222
  });
  it('judges nothing when only one of the two says so, or without a history', () => {
    expect(small(57.54, 59.35, 376.27, 483.36)).toEqual([]); // Contour RollerMouse: its history is the cheap, wrong offer
    expect(small(215.07, 1344.02, 1344.02)).toEqual([]);
    expect(small(null, 126.9, 137.9, 21451.88)).toEqual([]);
  });
  it('never takes a model\'s only listing, nor all of them', () => {
    expect(small(100, 9000)).toEqual([]);
    expect(small(100, 10, 9000)).toEqual([]);
  });
});

// Owner 2026-12-26 (Xeon Silver 4208 at 199 € among ~1100 €): a low price a second source also gives is shown.
describe('a low price confirmed by a second source', () => {
  const at = (source: string, price: number, i = 0): L => ({ id: `${source}-${price}-${i}`, source, price, key: 'xeon' });
  const dear = [1069.55, 1114.9, 1200.66, 1200.66].map((p, i) => at('eshop', p, i));
  const judge = (lows: L[], confirm: boolean) => suspectListings([...lows, ...dear], (l) => l.key, confirm).size;
  const xeon = [at('skroutz', 199), at('bestprice', 199), at('shopflix', 199)];

  it('stays when a second source agrees', () => {
    expect(judge(xeon, true)).toBe(0);
    expect(judge([at('skroutz', 199), at('bestprice', 205)], true)).toBe(0);
  });
  it('is still flagged without the exception (RAM and PSU classes), from one source only, or more than 5% apart', () => {
    expect(judge(xeon, false)).toBe(3);
    expect(judge([at('skroutz', 199), at('skroutz', 199, 1)], true)).toBe(2);
    expect(judge([at('skroutz', 199), at('bestprice', 215)], true)).toBe(2);
  });
  it('never excuses a price far above', () => {
    expect(judge([at('skroutz', 9000), at('bestprice', 9000)], true)).toBe(2);
  });
});
