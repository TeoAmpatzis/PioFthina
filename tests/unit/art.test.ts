import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ART_CATEGORIES, CategoryArt, CircuitTraces, ErrorArt, HeroPc } from '../../src/ui/art';
import { REGISTRY } from '../../src/lib/registry';
import { HeroStage } from '../../src/ui/HeroStage';

const html = (c: ReturnType<typeof createElement>) => renderToStaticMarkup(c);

describe('generated art', () => {
  it('has the 13 categories, each non-empty, 86 shapes in all', () => {
    expect([...ART_CATEGORIES].sort()).toEqual(Object.keys(REGISTRY).sort());
    expect(ART_CATEGORIES).toHaveLength(13);
    let paths = 0;
    for (const cat of ART_CATEGORIES) {
      const m = html(createElement(CategoryArt, { cat }));
      const n = (m.match(/<path /g) ?? []).length;
      expect(n, cat).toBeGreaterThan(0);
      paths += n;
    }
    expect(paths).toBe(86);
    expect((html(createElement(CategoryArt, { cat: 'gpu', white: true })).match(/<path /g) ?? []).length).toBe(11);
  });

  it('renders hero, traces, error art and the stage without leftovers', () => {
    const all = [
      html(createElement(HeroPc)),
      html(createElement(CircuitTraces)),
      ...(['notfound', 'error', 'offline', 'search'] as const).map((kind) => html(createElement(ErrorArt, { kind }))),
      html(createElement(HeroStage, { parts: [{ label: 'CPU', name: 'x', pos: { left: 0 } }], card: { label: 'a', price: 'b', cta: 'c' } })),
      ...ART_CATEGORIES.map((cat) => html(createElement(CategoryArt, { cat }))),
    ];
    for (const m of all) {
      expect(m.length).toBeGreaterThan(50);
      expect(m).not.toContain('{{');
      expect(m).not.toContain('undefined');
    }
  });
});
