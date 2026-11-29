// tierText.test.ts — rule 2: performance only as "tier N at <resolution>"
import { describe, expect, it } from 'vitest';
import { tierText, TIER_HELP } from '../../src/lib/tierText';

describe('tierText', () => {
  it('a measured card', () => {
    expect(tierText('gpu', 'RTX 5080', '1440p', 16)).toEqual({ el: 'επίπεδο 8 σε 1440p', en: 'tier 8 at 1440p' });
  });
  it('4K is written 4K', () => {
    expect(tierText('gpu', 'RX 9070 XT', '4k', 16).el).toBe('επίπεδο 6 σε 4K');
  });
  it('Review Focus 3: no measurement at this resolution says where the number comes from', () => {
    expect(tierText('gpu', 'RTX 5070', '1080p', 12)).toEqual({
      el: 'επίπεδο 6 σε 1080p (εκτίμηση από τα 1440p)',
      en: 'tier 6 at 1080p (estimate from 1440p)',
    });
  });
  it('Review Focus 3: a card outside the table never shows a bare number', () => {
    expect(tierText('gpu', 'GT 710', '1080p', 2)).toEqual({ el: "δεν έχουμε επίπεδο γι' αυτή την κάρτα", en: 'we have no tier for this card' });
  });
  it('a CPU has one tier, not per resolution (Π-8, pending owner answer)', () => {
    expect(tierText('cpu', 'Ryzen 7 9800X3D', '1440p').el).toBe('επίπεδο 10 στα παιχνίδια');
  });
  it('never fps, percent or easy/good words', () => {
    const all = [tierText('gpu', 'RTX 5060', '1080p', 8), TIER_HELP.gpu, TIER_HELP.cpu].flatMap((t) => [t.el, t.en]).join(' ');
    expect(all).not.toMatch(/fps|%|Άνετα|Οριακά|Easy|Borderline/i);
  });
});
