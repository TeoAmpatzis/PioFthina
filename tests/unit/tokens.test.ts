// Every text/background pair the design system uses passes WCAG AA in both themes (dark: `:root,
// [data-theme='dark']`, light: `[data-theme='light']`), and the print stylesheet (dark text on white)
// passes too — computed from src/ui/tokens.css itself (the same pairs the /_preview catalogue shows).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PAIRS, contrast, luminance, parseRgb, type Rgb } from '../../src/ui/contrast';

const css = readFileSync(new URL('../../src/ui/tokens.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

/** Declarations of the first block in `text` whose selector matches `selector`. */
function block(text: string, selector: RegExp): Record<string, string> {
  const m = text.match(new RegExp(`${selector.source}\\s*\\{([^{}]*)\\}`));
  if (!m) throw new Error(`no block for ${selector}`);
  return Object.fromEntries([...m[1].matchAll(/--([\w-]+)\s*:\s*([^;]+);/g)].map((d) => [d[1], d[2].trim()]));
}

function resolver(vars: Record<string, string>) {
  const get = (name: string, depth = 0): string => {
    const v = vars[name];
    if (v == null || depth > 10) throw new Error(`unresolved --${name}`);
    const ref = v.match(/^var\(--([\w-]+)\)$/);
    return ref ? get(ref[1], depth + 1) : v;
  };
  return get;
}

const dark = block(css, /:root,\s*\[data-theme='dark'\]/);
const light = block(css, /\[data-theme='light'\]/);
const print = block(css.slice(css.indexOf('@media print')), /:root/);
const label = (p: (typeof PAIRS)[number]) => `${p.fg} on ${p.bg} ≥ ${p.min} (${typeof p.use === 'string' ? p.use : p.use.en})`;
const ratio = (get: (n: string) => string, a: string, b: string) => contrast(parseRgb(get(a)), parseRgb(get(b)));

describe('dark (the site)', () => {
  const get = resolver(dark);
  for (const p of PAIRS) {
    it(label(p), () => expect(ratio(get, p.fg, p.bg)).toBeGreaterThanOrEqual(p.min));
  }
});

describe('light (same role names, own values)', () => {
  const get = resolver({ ...dark, ...light });
  it('sets color-scheme: light', () => expect(css).toMatch(/\[data-theme='light'\]\s*\{\s*color-scheme:\s*light;/));
  it('redefines every role the dark set defines in PAIRS', () => {
    for (const name of new Set(PAIRS.flatMap((p) => [p.fg, p.bg]))) expect(light, `--${name}`).toHaveProperty(name);
  });
  for (const p of PAIRS) {
    it(label(p), () => expect(ratio(get, p.fg, p.bg)).toBeGreaterThanOrEqual(p.min));
  }
});

describe('gradient: fills carry dark text (hybrid), title text ends hold 3:1 on page and cards (both themes)', () => {
  for (const [theme, vars] of [['dark', dark], ['light', { ...dark, ...light }]] as const) {
    const get = resolver(vars);
    for (const end of ['grad-text-from', 'grad-text-to', 'grad-text-h'])
      for (const bg of ['page', 'panel'])
        it(`${theme}: ${end} on ${bg}`, () => expect(ratio(get, end, bg)).toBeGreaterThanOrEqual(3));
    for (const end of ['brand-grad-from', 'brand-grad-to'])
      it(`${theme}: on-brand on fill ${end}`, () => expect(ratio(get, 'on-brand', end)).toBeGreaterThanOrEqual(4.5));
  }
  it('the light fills are the bright board gradient, the light text ends are deeper', () => {
    const get = resolver({ ...dark, ...light });
    expect(get('brand-grad-from')).toBe('255 106 43');
    expect(luminance(parseRgb(get('grad-text-from')))).toBeLessThan(luminance(parseRgb(get('brand-grad-from'))));
  });
});

describe('translucent roles: text on glass / field composited over the surface under it (both themes)', () => {
  const over = (get: (n: string) => string, top: string, under: string): Rgb => {
    const a = Number(get(`${top}-a`));
    expect(a, `--${top}-a`).toBeGreaterThan(0);
    const t = parseRgb(get(top));
    const u = parseRgb(get(under));
    return t.map((c, i) => Math.round(c * a + u[i] * (1 - a))) as Rgb;
  };
  for (const [theme, vars] of [['dark', dark], ['light', { ...dark, ...light }]] as const) {
    const get = resolver(vars);
    for (const [glass, under] of [['glass', 'page'], ['glass-strong', 'page'], ['field', 'panel'], ['field', 'page']] as const)
      for (const fg of ['fg', 'fg-soft', 'muted'])
        it(`${theme}: ${fg} on ${glass} over ${under} >= 4.5`, () =>
          expect(contrast(parseRgb(get(fg)), over(get, glass, under))).toBeGreaterThanOrEqual(4.5));
    it(`${theme}: glass-line, dot and trace carry an alpha`, () => {
      for (const r of ['glass-line', 'dot', 'trace', 'blob-p', 'blob-s', 'blob-h', 'p-glow', 'scrim']) expect(get(`${r}-a`), r).toMatch(/^0?\.\d+$/);
    });
  }
  it('board-only roles exist in dark and the illustration set in both themes', () => {
    for (const r of ['h', 'gold', 'tile', 'on-ok', 'drop-tick', 'hero-bg', 'hero-solid', 'stats-bg', 'card-shadow', 'font-display', 'radius-5xl']) expect(dark, `--${r}`).toHaveProperty(r);
    for (const r of ['case-top', 'case-side', 'case-in', 'case-in2', 'case-line', 'board', 'board-line', 'gpu', 'blade', 'shadow', 'trace'])
      expect(dark, `--pc-${r}`).toHaveProperty(`pc-${r}`);
    for (const r of ['hero-bg', 'stats-bg', 'card-shadow', 'tile', 'pc-case-top', 'pc-blade', 'pc-shadow']) expect(light, `--${r}`).toHaveProperty(r);
  });
  it('fonts: Commissioner body, Play display; radii reach 34', () => {
    expect(dark['font-sans']).toMatch(/^Commissioner/);
    expect(dark['font-display']).toMatch(/^Play/);
    expect(dark['radius-5xl']).toBe('34px');
  });
});

describe('photo tile ring (white photo squares must not vanish)', () => {
  it('dark keeps the container outline', () => expect(dark['photo-ring']).toBe('var(--edge)'));
  it('light ring is visible against the white tile / cards and the page', () => {
    const get = resolver({ ...dark, ...light });
    expect(ratio(get, 'photo-ring', 'panel')).toBeGreaterThanOrEqual(1.4);
    expect(ratio(get, 'photo-ring', 'page')).toBeGreaterThanOrEqual(1.2);
  });
});

describe('print (dark text on white)', () => {
  const get = resolver({ ...dark, ...print });
  // Pairs whose colours the print sheet sets (the rest, e.g. hover states, never print).
  for (const p of PAIRS.filter((x) => x.fg in print && x.bg in print)) {
    it(label(p), () => expect(ratio(get, p.fg, p.bg)).toBeGreaterThanOrEqual(p.min));
  }
});
