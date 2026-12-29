// The one table of changed addresses (scraper/category_moves.json): the older price history is joined when the build reads it.
import { describe, expect, it } from 'vitest';
import { joinMovedHistory, unionPoints, withJoinedKeys } from '../../src/lib/historyJoin';
import type { AliasFile } from '../../src/types';

const p = (d: string, min: number, i?: 1) => ({ d, min, source: 'plaisio', ...(i ? { i } : {}) }) as never;
const input = (chips: string[], history: object, imported: object = {}) => ({ latest: { listings: chips.map((chip) => ({ chip })) }, history, imported }) as never;
const none = {} as AliasFile['cats'];

describe('joined history of moved models', () => {
  it('one point a day: our own beats an imported one, else the lower price', () => {
    expect(unionPoints([p('2026-12-02', 9), p('2026-12-03', 5, 1)], [p('2026-12-01', 7), p('2026-12-02', 8), p('2026-12-03', 6)])).toEqual([p('2026-12-01', 7), p('2026-12-02', 8), p('2026-12-03', 6)]);
  });
  it('many old addresses end at one model, across categories and in one; the files read are only added to', () => {
    const cooler = { acmefanx1triplepack: [p('2026-12-01', 30)] };
    const inputs = {
      cooler: input([], cooler, { acmefanx1triplepack: { d: '2026-10-01', low: 28 } }),
      fan: input(['Acme X1 120mm ×3'], { acmex1120mm3: [p('2026-12-03', 31)], acmebl1120mm: [p('2026-12-02', 32)] }),
    };
    const moves = { '/cooler/acme-fan-x1-triple-pack': '/fan/acme-x1-120mm-x3', '/fan/acme-bl1-120mm': '/fan/acme-x1-120mm-x3', '/fan/unknown': '/fan/acme-x1-120mm-x3' };
    const joined = joinMovedHistory(inputs, moves, none);
    const fan = (inputs.fan as unknown as { history: Record<string, unknown>; imported: Record<string, unknown> });
    expect(fan.history.acmex1120mm3).toEqual([p('2026-12-01', 30), p('2026-12-02', 32), p('2026-12-03', 31)]);
    expect(fan.imported.acmex1120mm3).toEqual({ d: '2026-10-01', low: 28 });
    expect(cooler).toEqual({ acmefanx1triplepack: [p('2026-12-01', 30)] });
    expect(joined).toHaveLength(2);
    // Saved builds follow a rename inside the category; an old rename away from the living key would be a cycle.
    expect(withJoinedKeys({ fan: { acmex1120mm3: 'acmebl1120mm', a: 'b' } }, joined).fan).toEqual({ a: 'b', acmebl1120mm: 'acmex1120mm3' });
  });
  it('an old address that has listings keeps its own history', () => {
    const inputs = { fan: input(['Acme A 120mm', 'Acme B 120mm'], { acmea120mm: [p('2026-12-01', 1)], acmeb120mm: [p('2026-12-02', 2)] }) };
    expect(joinMovedHistory(inputs, { '/fan/acme-a-120mm': '/fan/acme-b-120mm' }, none)).toEqual([]);
  });
  it('a page that was split joins no product; the other moves still do', () => {
    const history = { mixed: [p('2026-12-01', 1)], acmea120mm: [p('2026-12-02', 2)] };
    const inputs = { fan: input(['Acme B 120mm'], history) };
    const joined = joinMovedHistory(inputs, { '/fan/mixed': '/fan', '/fan/acme-a-120mm': '/fan/acme-b-120mm' }, none);
    expect(joined.map((j) => j.oldKey)).toEqual(['acmea120mm']);
    expect(history).toEqual({ mixed: [p('2026-12-01', 1)], acmea120mm: [p('2026-12-02', 2)], acmeb120mm: [p('2026-12-02', 2)] });
  });
});
