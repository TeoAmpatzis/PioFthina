// The theme choice (Task 6.2): stored in localStorage `theme`, applied as data-theme on <html>, 'system' follows the device.
// The inline script in index.html does the same before first paint; both are tested here.
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { initTheme, readTheme, setTheme } from '../../src/lib/theme';

type Listener = () => void;
let store: Record<string, string>;
let attrs: Record<string, string>;
let metas: { media: string; content: string }[];
let deviceDark: boolean;
let listeners: Set<Listener>;
let throwing: boolean;

const mq = () => ({
  get matches() {
    return deviceDark;
  },
  addEventListener: (_: string, l: Listener) => void listeners.add(l),
  removeEventListener: (_: string, l: Listener) => void listeners.delete(l),
});

beforeEach(() => {
  store = {};
  attrs = {};
  metas = [
    { media: '(prefers-color-scheme: dark)', content: '#120B09' },
    { media: '(prefers-color-scheme: light)', content: '#FFF6EE' },
  ];
  deviceDark = true;
  listeners = new Set();
  throwing = false;
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => {
      if (throwing) throw new Error('blocked');
      return k in store ? store[k] : null;
    },
    setItem: (k: string, v: string) => {
      if (throwing) throw new Error('blocked');
      store[k] = v;
    },
    removeItem: (k: string) => void delete store[k],
  });
  vi.stubGlobal('document', {
    documentElement: { setAttribute: (k: string, v: string) => void (attrs[k] = v) },
    querySelectorAll: () =>
      metas.map((m) => ({ getAttribute: (k: string) => (k === 'media' ? m.media : m.content), setAttribute: (_: string, v: string) => void (m.content = v) })),
  });
  vi.stubGlobal('matchMedia', (q: string) => {
    expect(q).toBe('(prefers-color-scheme: dark)');
    return mq();
  });
});
afterEach(() => {
  setTheme('dark'); // drops a system listener left by a test
  vi.unstubAllGlobals();
});

describe('readTheme', () => {
  it('a missing, invalid or unreadable value is the device', () => {
    expect(readTheme()).toBe('system');
    store.theme = 'purple';
    expect(readTheme()).toBe('system');
    store.theme = '';
    expect(readTheme()).toBe('system');
    throwing = true;
    expect(readTheme()).toBe('system');
  });
  it('reads dark, light and system', () => {
    for (const c of ['dark', 'light', 'system'] as const) {
      store.theme = c;
      expect(readTheme()).toBe(c);
    }
  });
});

describe('setTheme', () => {
  it('stores the choice and sets data-theme on <html>', () => {
    setTheme('light');
    expect(store.theme).toBe('light');
    expect(attrs['data-theme']).toBe('light');
    setTheme('dark');
    expect(store.theme).toBe('dark');
    expect(attrs['data-theme']).toBe('dark');
  });
  it('system resolves by the device and follows it while chosen', () => {
    deviceDark = false;
    setTheme('system');
    expect(store.theme).toBe('system');
    expect(attrs['data-theme']).toBe('light');
    expect(listeners.size).toBe(1);
    deviceDark = true;
    listeners.forEach((l) => l());
    expect(attrs['data-theme']).toBe('dark');
  });
  it('a fixed choice stops listening to the device, and one listener at most', () => {
    setTheme('system');
    setTheme('system');
    expect(listeners.size).toBe(1);
    setTheme('light');
    expect(listeners.size).toBe(0);
    expect(attrs['data-theme']).toBe('light');
  });
  it('a chosen theme sets both theme-color metas; the device gives each its own colour back', () => {
    setTheme('light');
    expect(metas.map((m) => m.content)).toEqual(['#FFF6EE', '#FFF6EE']);
    setTheme('dark');
    expect(metas.map((m) => m.content)).toEqual(['#120B09', '#120B09']);
    setTheme('system');
    expect(metas.map((m) => m.content)).toEqual(['#120B09', '#FFF6EE']);
  });
  it('still applies when the browser will not store it', () => {
    throwing = true;
    expect(() => setTheme('light')).not.toThrow();
    expect(attrs['data-theme']).toBe('light');
  });
});

describe('initTheme', () => {
  it('applies the stored choice without writing anything', () => {
    store.theme = 'light';
    initTheme();
    expect(attrs['data-theme']).toBe('light');
    store = {};
    initTheme();
    expect(store).toEqual({});
    expect(attrs['data-theme']).toBe('dark');
    expect(listeners.size).toBe(1);
  });
});

describe('the inline script in index.html (before first paint)', () => {
  const html = readFileSync('index.html', 'utf8');
  const script = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).find((s) => s.includes("'theme'"))!;
  const run = (opts: { stored?: string | null; dark?: boolean; storageThrows?: boolean; mediaThrows?: boolean }) => {
    const root: { dataset: Record<string, string>; lang?: string } = { dataset: {} };
    const ls = {
      getItem: (k: string) => {
        if (opts.storageThrows) throw new Error('blocked');
        return k === 'theme' ? (opts.stored ?? null) : null;
      },
    };
    const mm = (q: string) => {
      if (opts.mediaThrows) throw new Error('no matchMedia');
      return { matches: q === '(prefers-color-scheme: dark)' ? !!opts.dark : false };
    };
    new Function('localStorage', 'document', 'navigator', 'matchMedia', script)(ls, { documentElement: root }, { language: 'el-GR' }, mm);
    return root;
  };
  it('exists and is small', () => {
    expect(script).toBeTruthy();
    expect(script.length).toBeLessThan(900);
  });
  it('a stored dark or light wins over the device', () => {
    expect(run({ stored: 'light', dark: true }).dataset.theme).toBe('light');
    expect(run({ stored: 'dark', dark: false }).dataset.theme).toBe('dark');
  });
  it('system, missing or invalid follows the device', () => {
    for (const stored of ['system', null, 'x']) {
      expect(run({ stored, dark: true }).dataset.theme).toBe('dark');
      expect(run({ stored, dark: false }).dataset.theme).toBe('light');
    }
  });
  it('blocked storage still follows the device; nothing throws when everything fails', () => {
    expect(run({ storageThrows: true, dark: false }).dataset.theme).toBe('light');
    expect(() => run({ storageThrows: true, mediaThrows: true })).not.toThrow();
  });
  // Googlebot renders with an en-US browser and indexed the site in English while the browser decided the language.
  it('the language is Greek unless the visitor chose English, whatever the browser says', () => {
    const langFor = (stored: string | null) => {
      const root: { dataset: Record<string, string>; lang: string } = { dataset: {}, lang: 'el' };
      const ls = { getItem: (k: string) => (k === 'lang' ? stored : null) };
      new Function('localStorage', 'document', 'navigator', 'matchMedia', script)(ls, { documentElement: root }, { language: 'en-US' }, () => ({ matches: false }));
      return root.lang;
    };
    expect(langFor(null)).toBe('el');
    expect(langFor('fr')).toBe('el');
    expect(langFor('en')).toBe('en');
  });
  it('the fixed class="dark" is gone and the theme-color is per theme', () => {
    expect(html).not.toMatch(/<html[^>]*class="dark"/);
    expect(html).toMatch(/<meta name="theme-color" content="#120B09" media="\(prefers-color-scheme: dark\)"/);
    expect(html).toMatch(/<meta name="theme-color" content="#FFF6EE" media="\(prefers-color-scheme: light\)"/);
  });
});
