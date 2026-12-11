import { describe, expect, it } from 'vitest';
import { greekLayoutToLatin } from '../../src/lib/searchLayout';

describe('greekLayoutToLatin: a Latin query typed on the Greek keyboard layout', () => {
  it('«ρτχ 5060» is «rtx 5060»', () => expect(greekLayoutToLatin('ρτχ 5060')).toBe('rtx 5060'));
  it('keeps capitals, ignores accents', () => {
    expect(greekLayoutToLatin('ΡΤΧ 5060')).toBe('RTX 5060');
    expect(greekLayoutToLatin('Ρύζεν 7')).toBe('Ryzen 7'); // ρ→r, ύ→y (υ), ζ→z, ε→e, ν→n
  });
  it('the final sigma is the key «w»', () => expect(greekLayoutToLatin('ς')).toBe('w'));
  it('a word that is real Greek stays a Greek query: only text with at least one Greek letter is converted, other characters stay', () => {
    expect(greekLayoutToLatin('ρτχ 5060 ti')).toBe('rtx 5060 ti');
    expect(greekLayoutToLatin('rtx 5060')).toBeNull();
    expect(greekLayoutToLatin('')).toBeNull();
    expect(greekLayoutToLatin('5060')).toBeNull();
  });
});
