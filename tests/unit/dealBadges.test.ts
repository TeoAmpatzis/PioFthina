import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { T } from '../../src/lib/i18n';
import { DealBadge } from '../../src/ui/DealBadges';
import { badgeFor } from '../../src/ui/dealStrings';

const lang = vi.hoisted(() => ({ v: 'en' }));
vi.mock('../../src/lib/i18n', async (original) => ({ ...await original<typeof import('../../src/lib/i18n')>(), useLang: () => lang.v }));

describe('badgeFor', () => {
  it('confirmed beats declared', () => expect(badgeFor({ confirmed: true, declared: true, low: false })).toEqual(['confirmed']));
  it('confirmed beats a deal at one price only, which beats declared', () => {
    expect(badgeFor({ confirmed: true, alone: true, declared: true, low: false })).toEqual(['confirmed']);
    expect(badgeFor({ confirmed: false, alone: true, declared: true, low: true })).toEqual(['alone', 'low']);
  });
  it('declared alone', () => expect(badgeFor({ confirmed: false, declared: true, low: false })).toEqual(['declared']));
  it('all-time low alone', () => expect(badgeFor({ confirmed: false, declared: false, low: true })).toEqual(['low']));
  it('low and confirmed together', () => expect(badgeFor({ confirmed: true, declared: false, low: true })).toEqual(['confirmed', 'low']));
  it('nothing', () => expect(badgeFor({ confirmed: false, declared: false, low: false })).toEqual([]));
});

const html = (p: Parameters<typeof DealBadge>[0]) => renderToStaticMarkup(createElement(DealBadge, p));

it('chart label before a price keeps the neuter form', () => expect(T.allTimeLowValue.el).toBe('Χαμηλότερο που έχουμε καταγράψει'));

describe('DealBadge', () => {
  it('English: words, tones, help with the source name', () => {
    lang.v = 'en';
    expect(html({ kind: 'confirmed', pct: 12 })).toMatch(/ui-badge--success[^>]*>Confirmed −12%/);
    expect(html({ kind: 'confirmed', pct: 12 })).toContain('Below the usual price');
    const d = html({ kind: 'declared', pct: 10, source: 'skroutz' });
    expect(d).toMatch(/ui-badge--info[^>]*>Declared by the shop −10%/);
    expect(d).toContain('Skroutz says so; we have not confirmed it with the history.');
    expect(d).toContain('role="tooltip"');
    expect(d).toContain('tabindex="0"');
    expect(html({ kind: 'low' })).toMatch(/ui-badge--brand[^>]*>Lowest we have recorded/);
    expect(html({ kind: 'low', short: true })).toContain('New low');
  });
  it('Greek: words, tones, help with the source name', () => {
    lang.v = 'el';
    expect(html({ kind: 'confirmed', pct: 12 })).toContain('Επιβεβαιωμένη −12%');
    const d = html({ kind: 'declared', pct: 10, source: 'skroutz' });
    expect(d).toContain('Δηλωμένη από το κατάστημα −10%');
    expect(d).toContain('Το λέει το Skroutz· δεν το έχουμε επιβεβαιώσει με το ιστορικό.');
    expect(html({ kind: 'low' })).toContain('Χαμηλότερη που έχουμε καταγράψει');
  });
  it('a deal at one price only: warning tone, its own words and help, in both languages', () => {
    lang.v = 'en';
    const d = html({ kind: 'alone', pct: 31 });
    expect(d).toMatch(/ui-badge--warning[^>]*>Only one price this low −31%/);
    expect(d).toContain('the other prices are much higher');
    expect(html({ kind: 'alone', pct: 31, short: true })).toMatch(/>Only one price this low</);
    lang.v = 'el';
    expect(html({ kind: 'alone', pct: 31 })).toContain('Μόνο μία τόσο χαμηλή τιμή −31%');
  });
  it('help is hover-bridged, not dismissed at first, end alignment anchors right', () => {
    lang.v = 'en';
    const d = html({ kind: 'declared', pct: 10, source: 'skroutz' });
    expect(d).not.toContain('data-dismissed');
    expect(d).toContain('pb-2');
    expect(d).toContain('left-0');
    expect(html({ kind: 'confirmed', pct: 7, align: 'end' })).toContain('right-0');
  });
  it('no dark: variants, no unresolved placeholder', () => {
    for (const p of [{ kind: 'confirmed', pct: 7 }, { kind: 'alone', pct: 7 }, { kind: 'declared', pct: 5, source: 'bestprice' }, { kind: 'low' }] as const) {
      const h = html(p);
      expect(h).not.toContain('dark:');
      expect(h).not.toMatch(/\{(pct|source)\}/);
    }
  });
});
