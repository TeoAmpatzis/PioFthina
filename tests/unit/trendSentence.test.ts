import { describe, expect, it } from 'vitest';
import { countText, trendSentence } from '../../src/components/catalogue/strings';
import type { Text } from '../../src/lib/i18n';

const bi = (x: Text) => x as { el: string; en: string }; // trendSentence always returns both languages
const t = (n: number, up: number, down: number) => bi(trendSentence({ pct: 3, up, down, n, since: '2026-11-12' }));

describe('trendSentence', () => {
  it('formats every count with an explicit locale', () => {
    const s = t(2533, 1042, 300);
    expect(s.en).toContain('1,042 got dearer and 300 cheaper');
    expect(s.en).toContain('2,533 models');
    expect(s.el).toContain('1.042');
    expect(s.el).toContain('2.533');
    expect(countText(1042, 'el')).toBe('1.042');
  });
  it('says nothing about 0 models: a new category keeps its own wording', () => {
    const s = bi(trendSentence({ pct: null, up: 0, down: 0, n: 0, since: '2026-11-12' }));
    expect(s.en).toContain('new category');
    expect(s.en).not.toMatch(/of 0/);
    expect(s.el).not.toMatch(/από τα 0/);
    expect(bi(trendSentence({ pct: 1, up: 0, down: 0, n: 0, since: null })).en).toContain('new category');
  });
  it('uses the singular for one model', () => {
    const s = t(1, 1, 0);
    expect(s.en).toContain('of 1 model with');
    expect(s.el).toContain('από το 1 μοντέλο');
  });
});
