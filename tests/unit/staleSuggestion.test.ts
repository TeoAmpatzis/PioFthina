import { describe, expect, it } from 'vitest';
import { staleSuggestion } from '../../src/lib/categoryRules';

describe('staleSuggestion', () => {
  it('gpu: older series only', () => {
    expect(staleSuggestion('gpu', { chip: 'RTX 5070' }, { chip: 'RTX 4070' })).toBe(true);
    expect(staleSuggestion('gpu', { chip: 'RTX 4070' }, { chip: 'RTX 5070' })).toBe(false);
  });
  it('cpu: two or more sockets older on the platform', () => {
    expect(staleSuggestion('cpu', { socket: 'LGA1851' }, { socket: 'LGA1700' })).toBe(false);
    expect(staleSuggestion('cpu', { socket: 'LGA1851' }, { socket: 'LGA1200' })).toBe(true);
    expect(staleSuggestion('cpu', { socket: 'AM5' }, { socket: 'AM4' })).toBe(false);
    expect(staleSuggestion('cpu', { socket: 'AM4' }, { socket: 'AM5' })).toBe(false);
    expect(staleSuggestion('cpu', { socket: 'AM5' }, { socket: 'LGA1151' })).toBe(false);
    expect(staleSuggestion('cpu', { socket: null }, { socket: 'LGA1151' })).toBe(false);
  });
  it('mobo: same socket; ram: same type; others never', () => {
    expect(staleSuggestion('mobo', { socket: 'AM5' }, { socket: 'AM4' })).toBe(true);
    expect(staleSuggestion('mobo', { socket: 'AM5' }, { socket: 'AM5' })).toBe(false);
    expect(staleSuggestion('ram', { type: 'DDR5' }, { type: 'DDR4' })).toBe(true);
    expect(staleSuggestion('ram', { type: 'DDR5' }, { type: null })).toBe(false);
    expect(staleSuggestion('psu', { chip: 'a' }, { chip: 'b' })).toBe(false);
  });
});
