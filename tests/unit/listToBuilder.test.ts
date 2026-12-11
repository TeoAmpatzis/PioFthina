import { describe, expect, it } from 'vitest';
import { builderKey, listToBuilder } from '../../src/lib/listToBuilder';

const p = (cat: string, key: string, name = key) => ({ cat, key, name }) as Parameters<typeof listToBuilder>[0][number];

describe('listToBuilder', () => {
  it('nothing ticked', () => expect(listToBuilder([])).toEqual({ kind: 'none' }));
  it('one part per slot goes to its line, with its name', () => {
    expect(listToBuilder([p('cpu', 'Ryzen 7 7700|true', 'Ryzen 7 7700'), p('gpu', 'skroutz:1', 'RTX 5070')])).toEqual({
      kind: 'ok',
      parts: { cpu: { key: 'Ryzen 7 7700|true', name: 'Ryzen 7 7700' }, gpu: { key: 'skroutz:1', name: 'RTX 5070' } },
    });
  });
  it('a second drive goes to storage2; a third does not fit', () => {
    const two = listToBuilder([p('storage', 'a'), p('storage', 'b')]);
    expect(two).toMatchObject({ kind: 'ok', parts: { storage: { key: 'a' }, storage2: { key: 'b' } } });
    expect(listToBuilder([p('storage', 'a'), p('storage', 'b'), p('storage', 'c')])).toEqual({ kind: 'bad', why: 'dup' });
  });
  it('two of any other part do not fit', () => expect(listToBuilder([p('ram', 'a'), p('ram', 'b')])).toEqual({ kind: 'bad', why: 'dup' }));
  it('a monitor, mouse or laptop is not a builder part', () => {
    expect(listToBuilder([p('gpu', 'a'), p('monitor', 'm')])).toEqual({ kind: 'bad', why: 'cat' });
    expect(listToBuilder([p('laptops', 'l')])).toEqual({ kind: 'bad', why: 'cat' });
  });
});

describe('builderKey', () => {
  const e = (listings: object[], parts: object | null) => ({ key: 'm', listings, parts }) as unknown as Parameters<typeof builderKey>[1];
  it('a card is its cheapest listing the builder has', () => {
    const m = e([{ id: 'x:1', chip: 'c' }, { id: 'x:2', chip: 'c' }], { 'x:2': {} });
    expect(builderKey('gpu', m)).toBe('x:2');
  });
  it('a CPU is its chip and box', () => expect(builderKey('cpu', e([{ id: 'a', chip: 'Ryzen 5', coolerIncluded: true }], { 'Ryzen 5|true': {} }))).toBe('Ryzen 5|true'));
  it('another part is the model key', () => expect(builderKey('ram', e([{ id: 'a', chip: 'c' }], { m: {} }))).toBe('m'));
  it('not a builder part, or nothing the builder knows', () => {
    expect(builderKey('monitor', e([{ id: 'a', chip: 'c' }], null))).toBeNull();
    expect(builderKey('gpu', e([{ id: 'a', chip: 'c' }], { other: {} }))).toBeNull();
  });
});
