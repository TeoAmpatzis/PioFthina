// tests/unit/proposedPc.test.ts — what the guide and the home page say about a PC they propose
import { readdirSync, readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { GUIDE as G } from '../../src/components/guide/guideStrings';
import { S } from '../../src/shell/home/texts';
import { HeroStage } from '../../src/ui/HeroStage';
import { UI } from '../../src/ui/strings';
import { connectorUnconfirmed } from '../../src/lib/builderEngine';
import type { Finding } from '../../src/engine';

describe('a proposed PC', () => {
  it('is never called ready: the graphics card connector cannot be confirmed', () => {
    const found: string[] = [];
    for (const f of readdirSync('src', { recursive: true, encoding: 'utf8' })) {
      if (!/\.tsx?$/.test(f)) continue;
      for (const m of readFileSync(`src/${f}`, 'utf8').matchAll(/\b(?:el|en):\s*(['"`])((?:\\.|(?!\1).)*)\1/g)) {
        if (/έτοιμ|\bready\b/i.test(m[2])) found.push(`${f}: ${m[2]}`);
      }
    }
    expect(found).toEqual([]);
  });

  it('over the budget says the price and by how much', () => {
    for (const s of [G.under.el, G.under.en]) expect(s).toMatch(/\{min\}.*\{over\}/);
  });

  it('with a graphics card says the connector is not confirmed, in the guide and on the home page', () => {
    expect(G.connector.el).toContain('βύσμα ρεύματος της κάρτας δεν επιβεβαιώνεται');
    expect(G.connector.en).toContain("card's power connector is not confirmed");
    expect(S.buildsNote.el).toContain('δεν επιβεβαιώνεται');
    expect(S.buildsNote.en).toContain('not confirmed');
    const html = renderToStaticMarkup(
      createElement(HeroStage, { parts: [{ label: 'GPU', name: 'x', pos: {}, note: S.connector.en }], card: { label: '', price: '', cta: '' } }),
    );
    expect(html).toContain('Connector unconfirmed');
  });

  it('says by the total that it includes an unconfirmed price', () => {
    const { el, en } = UI.unconfirmedTotal;
    expect(el).toContain('Το σύνολο περιλαμβάνει μη επιβεβαιωμένη τιμή');
    expect(en).toContain('includes an unconfirmed price');
    expect(S.buildsNote.el).toContain('και το σύνολο περιλαμβάνει μη επιβεβαιωμένη τιμή');
    expect(S.buildsNote.en).toContain('and the total includes an unconfirmed price');
  });

  it('in the builder, only while the card connector is not stated as confirmed', () => {
    const f = (status: Finding['status'], basis: Finding['basis']): Finding => ({ rule: 15, status, basis, parts: [], message: { el: '', en: '' } });
    expect(connectorUnconfirmed([f('unknown', 'unknown')], true)).toBe(true);
    expect(connectorUnconfirmed([f('note', 'estimate')], true)).toBe(true);
    expect(connectorUnconfirmed([f('pass', 'stated')], true)).toBe(false);
    expect(connectorUnconfirmed([], false)).toBe(false); // no card or no power supply: rule 15 says nothing
    expect(connectorUnconfirmed(null, true)).toBe(true); // checks not answered (or failed): the line keeps its room
    expect(connectorUnconfirmed(null, false)).toBe(false);
  });
});
