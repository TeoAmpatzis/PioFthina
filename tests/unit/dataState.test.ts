import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { DataState } from '../../src/ui/DataState';
import { StaleNotice, staleFor, type StaleIn } from '../../src/ui/nav';

const lang = vi.hoisted(() => ({ v: 'en' }));
vi.mock('../../src/lib/i18n', async (original) => ({ ...await original<typeof import('../../src/lib/i18n')>(), useLang: () => lang.v }));

const html = (kind: 'empty' | 'error' | 'gone', onAction?: () => void) => renderToStaticMarkup(createElement(DataState, { kind, onAction }));

describe('DataState', () => {
  it('Greek: exact sentences and action labels', () => {
    lang.v = 'el';
    expect(html('empty', () => {})).toContain('Δεν βρήκαμε προϊόντα με αυτά τα φίλτρα.');
    expect(html('empty', () => {})).toContain('Καθάρισε τα φίλτρα');
    expect(html('error', () => {})).toContain('Δεν φόρτωσαν οι τιμές. Δοκίμασε ξανά.');
    expect(html('error', () => {})).toContain('Ξαναδοκίμασε');
    expect(html('gone')).toContain('Αυτό το προϊόν δεν πωλείται αυτή τη στιγμή σε καμία από τις 5 πηγές.');
  });
  it('English: sentences and action labels', () => {
    lang.v = 'en';
    expect(html('empty', () => {})).toContain('Clear the filters');
    expect(html('error', () => {})).toContain("The prices didn&#x27;t load. Try again.");
    expect(html('error', () => {})).toContain('role="alert"');
    expect(html('gone')).toContain('any of the 5 sources');
  });
  it('no button without a handler, no dark: variants', () => {
    expect(html('empty')).not.toContain('<button');
    for (const k of ['empty', 'error', 'gone'] as const) expect(html(k, () => {})).not.toContain('dark:');
  });
});

it('staleFor keeps only the pairs of that category', () => {
  const x = (cat: 'gpu' | 'cpu') => ({ source: 'skroutz', cat, category: { el: '', en: '' }, updatedAt: '2026-01-01T00:00:00Z' }) as StaleIn[number];
  expect(staleFor([x('gpu'), x('cpu')], 'gpu')).toEqual([x('gpu')]);
  expect(staleFor([x('cpu')], 'gpu')).toEqual([]);
});

describe('StaleNotice', () => {
  const ago = (h: number) => new Date(Date.now() - h * 3_600_000 - 60_000).toISOString();
  const e = (source: string, cat: string, h: number) => ({ source, cat, category: { el: '', en: '' }, updatedAt: ago(h) }) as StaleIn[number];
  const notice = (staleIn: StaleIn, cat = 'gpu') => renderToStaticMarkup(createElement(StaleNotice, { staleIn, cat: cat as never })).replace(/\xa0/g, ' ');
  it('one sentence for a 26 h Skroutz GPU entry, both languages', () => {
    lang.v = 'el';
    expect(notice([e('skroutz', 'gpu', 26)])).toContain('Οι τιμές του Skroutz είναι 26 ωρών.');
    lang.v = 'en';
    expect(notice([e('skroutz', 'gpu', 26)])).toContain('Skroutz prices are 26 hours old.');
  });
  it('a fresh category renders nothing', () => expect(notice([e('skroutz', 'cpu', 26)])).toBe(''));
  it('two stale sources: one sentence each, oldest hour per source', () => {
    lang.v = 'en';
    const h = notice([e('skroutz', 'gpu', 26), e('bestprice', 'gpu', 30), e('skroutz', 'gpu', 40)]);
    expect(h).toContain('Skroutz prices are 40 hours old. BestPrice prices are 30 hours old.');
    expect(h).not.toContain('<button');
  });
  it('1 hour takes the singular genitive', async () => {
    const { staleLine } = await import('../../src/ui/stateStrings');
    expect(staleLine('el', 'X', new Date(Date.now() - 3_700_000).toISOString()).replace(/\xa0/g, ' ')).toBe('Οι τιμές του X είναι 1 ώρας.');
  });
});
