// QA brief 2026-12-24, builder and list items: D7 (loading is not "Missing" or €0.00), D8 (a missing part is not an
// incompatibility; problems and notes counted apart), D18 (list names, positive prices, waiting click), D21 (toast).
import { readFileSync } from 'node:fs';
import { createElement, isValidElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Finding } from '../../src/engine';

const fake = vi.hoisted(() => {
  (globalThis as { window?: unknown }).window = { addEventListener: () => {}, removeEventListener: () => {}, scrollTo: () => {} };
  return { query: '', list: {} as Record<string, unknown> };
});
vi.mock('../../src/lib/i18n', async (orig) => ({ ...(await orig<typeof import('../../src/lib/i18n')>()), useLang: () => 'en' }));
vi.mock('../../src/lib/router', async (orig) => ({ ...(await orig<typeof import('../../src/lib/router')>()), useQuery: () => fake.query }));
vi.mock('../../src/lib/myList', async (orig) => ({ ...(await orig<typeof import('../../src/lib/myList')>()), useMyList: () => fake.list }));
vi.mock('../../src/components/mylist/useDrops', async (orig) => ({ ...(await orig<typeof import('../../src/components/mylist/useDrops')>()), useEntries: () => () => undefined }));

import Review from '../../src/components/builder/Review';
import { HeartButton } from '../../src/components/mylist/HeartButton';
import MyListPage from '../../src/components/mylist/MyListPage';
import { countsText, firstIssue, missingPart } from '../../src/lib/builderEngine';
import { lineTitle } from '../../src/lib/copyList';
import { addItems, parseListFile, toggleItem, readList } from '../../src/lib/myList';
import { fall } from '../../src/components/mylist/useDrops';
import { navigate } from '../../src/lib/router';
import { dismissToast, showToast, undoToast } from '../../src/lib/toast';

const finding = (rule: number, status: string, parts: string[], en = `rule ${rule}`) =>
  ({ rule, status, basis: 'stated', parts, message: { el: en, en } }) as unknown as Finding;
const part = (category: string, key: string) => ({ category, key, name: key, quantity: 1, fields: {} }) as never;

beforeEach(() => {
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {}, removeItem: () => {} });
  vi.stubGlobal('location', { origin: 'https://x.test', pathname: '/list', search: '', hash: '' });
});
afterEach(() => {
  dismissToast();
  vi.unstubAllGlobals();
});

describe('D7: a loading build', () => {
  const state = (over: object) =>
    ({ build: {}, builtAt: null, findings: null, optFindings: null, resolvedLines: [], resolvedTotal: 0, pending: ['cpu'], pendingStorage2: true, gone: [], parts: [], power: null, slotFailed: () => false, ...over }) as never;
  const html = (over: object = {}) => renderToStaticMarkup(createElement(Review, { state: state(over), lang: 'en', onGo: () => {}, compact: true }));
  it('keeps the unconfirmed-total line while the card and power supply are still loading', () => {
    expect(html({ pending: ['gpu', 'psu'], findings: [] })).toContain('data-total-unconfirmed');
  });
  const line = (h: string, l: string) => h.split(`data-review-line="${l}"`)[1]?.split('</li>')[0];

  it('a saved part that is still loading says so, not "Missing", and there is no €0.00 total', () => {
    const h = html();
    expect(line(h, 'cpu')).toContain('Loading');
    expect(line(h, 'cpu')).not.toContain('Missing');
    expect(line(h, 'storage2')).toContain('Loading');
    expect(line(h, 'mobo')).toContain('Missing');
    expect(h.split('data-review-total=')[1]).not.toContain('€0.00');
  });
  it('a part whose file failed offers a retry, not an endless "Loading"', () => {
    expect(line(html({ slotFailed: () => true, pendingStorage2: false }), 'cpu')).toContain('Try again');
  });
  it('the loading overlay stays inside the summary card', () => {
    const css = readFileSync('src/components/builder/builder.css', 'utf8');
    expect(css).toMatch(/\.builder-sidebar > \[data-builder-summary\] \{ position: relative; top: auto; \}/);
  });
});

describe('D8: compatibility messages', () => {
  const noCooler = finding(11, 'error', ['cpu1'], 'no cooler');
  const socket = finding(2, 'error', ['cpu1', 'mb1'], 'socket');
  const parts = [part('cpu', 'cpu1'), part('mobo', 'mb1')];

  it('a missing cooler or card is told apart from an incompatibility', () => {
    expect(missingPart(noCooler)).toBe('cooler');
    expect(missingPart(finding(12, 'error', ['cpu1']))).toBe('gpu');
    expect(missingPart(socket)).toBeNull();
    expect(missingPart(finding(11, 'unknown', ['cpu1']))).toBeNull();
  });
  it('the button goes to the missing part, and a real incompatibility comes first', () => {
    expect(firstIssue([noCooler], parts)).toMatchObject({ line: 'cooler', missing: true });
    expect(firstIssue([noCooler, socket], parts)).toMatchObject({ line: 'mobo', missing: false });
    expect(firstIssue([finding(29, 'error', ['cpu1'])], parts)).toBeNull();
  });
  it('counts problems and notes apart', () => {
    const notes = [finding(20, 'unknown', ['mb1'], 'a'), finding(29, 'note', ['cpu1'], 'b')];
    expect(countsText('en', notes.slice(0, 1))).toBe('1\u00a0note'); // plural() keeps the number and its noun together
    expect(countsText('en', [socket, finding(14, 'error', ['mb1', 'cpu1']), ...notes, noCooler])).toBe('2\u00a0problems, 3\u00a0notes');
    expect(countsText('el', [socket])).toBe('1\u00a0πρόβλημα');
  });
  it('the checks say "Missing" for a cooler that is not chosen, never "Incompatible"', () => {
    const h = renderToStaticMarkup(createElement(Review, { state: { build: {}, builtAt: null, findings: [noCooler], optFindings: [], resolvedLines: [{ line: 'x' }], resolvedTotal: 0, pending: [], pendingStorage2: false, gone: [], parts: [], power: null } as never, lang: 'en', onGo: () => {}, compact: true }));
    const row = h.split('data-tone="info" data-rule="11"')[1].split('</li>')[0];
    expect(row).not.toContain('✕');
    expect(row).toContain('Missing');
    expect(row).toContain('Cooler');
    expect(row).not.toContain('Incompatible');
  });
});

describe('D8: the power supply line', () => {
  it('does not state the efficiency or the watts twice', () => {
    const offer = { watts: 600, efficiency: 'Bronze', formFactor: 'ATX', modular: null, atx3: null };
    const line = { line: 'psu', model: { chip: 'Armaggeddon Voltron Bronze 300FX 600W Bronze' }, offer } as never;
    expect(lineTitle(line, 'en')).toBe('Armaggeddon Voltron Bronze 300FX · 600 W · 80+ Bronze · ATX');
  });
});

describe('D18: the list', () => {
  const file = (items: object[]) => JSON.stringify({ v: 1, items });
  const item = { cat: 'gpu', slug: 'a', savedAt: '2026-12-01', savedPrice: 5 };

  it('refuses a saved price that is not above zero', () => {
    expect(parseListFile(file([{ ...item, savedPrice: -5 }]))).toBeNull();
    expect(parseListFile(file([{ ...item, savedPrice: 0 }]))).toBeNull();
  });
  it('never drops a product the visitor saved with no price, and reads no change from it', () => {
    const kept = readList({ getItem: () => file([{ ...item, savedPrice: 0 }]) });
    expect(kept).toHaveLength(1);
    expect(fall(kept[0], 40)).toBe(0);
  });
  it('keeps the product name; a bad name is dropped, not the item', () => {
    expect(parseListFile(file([{ ...item, name: 'NOD Flow Wireless' }]))![0].name).toBe('NOD Flow Wireless');
    expect(parseListFile(file([{ ...item, name: 7 }]))).toEqual([item]);
    const news = { cat: 'gpu', slug: 'b', savedPrice: 9, name: 'B' } as const;
    expect(toggleItem([], news, '2026-12-25')[0].name).toBe('B');
    expect(addItems([], [news], '2026-12-25')[0].name).toBe('B');
  });
  it('a row still loading shows the saved name, else "Loading", never the address words', () => {
    fake.query = '';
    fake.list = { items: [{ ...item, name: 'NOD Flow Wireless' }, { ...item, slug: 'old-one' }], has: () => false };
    const h = renderToStaticMarkup(createElement(MyListPage));
    expect(h).toContain('>NOD Flow Wireless</a>');
    expect(h).not.toContain('>old one</a>');
  });
  it('"Add them to my list" can be pressed before the prices load (the click waits for them)', () => {
    fake.query = '?items=gpu:nod-flow-wireless';
    fake.list = { items: [], has: () => false };
    const h = renderToStaticMarkup(createElement(MyListPage));
    const button = h.split('list-shared-actions')[1].split('</button>')[0];
    expect(button).toContain('Add them to my list');
    expect(button).not.toContain('disabled');
    expect(h).not.toContain('>nod flow wireless</a>');
  });
});

describe('D21: the toast', () => {
  const press = (el: unknown) => (isValidElement(el) ? (el.props as { onClick: () => void }).onClick() : undefined);

  it('removing with the heart replaces "Saved to your list"; Undo puts the same item back', () => {
    const saved = { cat: 'gpu', slug: 'a', savedAt: '2026-12-01', savedPrice: 5 };
    const back = vi.fn();
    const stale = vi.fn();
    const remove = vi.fn(() => back);
    fake.list = { items: [saved], has: () => true, remove, toggle: vi.fn(() => 'removed') };
    showToast({ el: 'α', en: 'a' }, stale);
    press(HeartButton({ cat: 'gpu', slug: 'a', price: 4, name: 'A' }));
    expect(remove).toHaveBeenCalledWith(saved);
    undoToast();
    expect(back).toHaveBeenCalledTimes(1);
    expect(stale).not.toHaveBeenCalled();
  });
  it('another page closes it, the same page with another query does not', () => {
    const loc = { origin: 'https://x.test', pathname: '/list', search: '', hash: '' };
    vi.stubGlobal('location', loc);
    vi.stubGlobal('history', { pushState: (_: unknown, __: string, to: string) => void (loc.pathname = to.split('?')[0]) });
    const undo = vi.fn();
    showToast({ el: 'α', en: 'a' }, undo);
    navigate('/list?x=1');
    navigate('/builder');
    undoToast();
    expect(undo).not.toHaveBeenCalled();
    showToast({ el: 'α', en: 'a' }, undo);
    navigate('/builder?mode=quick');
    undoToast();
    expect(undo).toHaveBeenCalledTimes(1);
  });
});
