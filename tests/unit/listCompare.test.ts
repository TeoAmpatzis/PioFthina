import { describe, expect, it } from 'vitest';
import { listCompare } from '../../src/lib/listCompare';

describe('listCompare', () => {
  it('needs 2 to 4 products of one category', () => {
    expect(listCompare([]).kind).toBe('none');
    expect(listCompare(['gpu']).kind).toBe('one');
    expect(listCompare(['gpu', 'cpu']).kind).toBe('mixed');
    expect(listCompare(['gpu', 'gpu'])).toEqual({ kind: 'ok', cat: 'gpu' });
    expect(listCompare(['gpu', 'gpu', 'gpu', 'gpu'])).toEqual({ kind: 'ok', cat: 'gpu' });
    expect(listCompare(['gpu', 'gpu', 'gpu', 'gpu', 'gpu']).kind).toBe('many');
  });
  it('a mixed selection stays mixed even when it is too long', () => {
    expect(listCompare(['gpu', 'gpu', 'gpu', 'gpu', 'cpu']).kind).toBe('mixed');
  });
});
