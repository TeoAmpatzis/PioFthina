import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { TierBlock, TierLabel } from '../../src/ui/TierLabel';

const lang = vi.hoisted(() => ({ v: 'en' }));
vi.mock('../../src/lib/i18n', async (original) => ({ ...await original<typeof import('../../src/lib/i18n')>(), useLang: () => lang.v }));

const html = () => renderToStaticMarkup(createElement(TierLabel, { kind: 'gpu', chip: 'RTX 5080', res: '1440p', vram: 16 }));

describe('TierLabel', () => {
  it('English: text and help button name', () => {
    lang.v = 'en';
    const h = html();
    expect(h).toContain('tier 8 at 1440p');
    expect(h).toContain('aria-label="What does the tier mean?"');
  });
  it('Greek: text and help button name', () => {
    lang.v = 'el';
    const h = html();
    expect(h).toContain('επίπεδο 8 σε 1440p');
    expect(h).toContain('aria-label="Τι σημαίνει το επίπεδο;"');
  });
  it('no fps or percent', () => {
    expect(html()).not.toMatch(/fps|%/i);
  });
  it('closed: the button has a name and no expanded/controls/describedby state', () => {
    const btn = /<button[^>]*>/.exec(html())![0];
    expect(btn).toContain('aria-label=');
    expect(btn).not.toMatch(/aria-(expanded|controls|describedby)/);
  });
  it('TierBlock: one block, one help button, the three resolutions', () => {
    lang.v = 'en';
    const h = renderToStaticMarkup(createElement(TierBlock, { chip: 'RTX 5080', vram: 16 }));
    expect(h.match(/<button/g)).toHaveLength(1);
    for (const r of ['1080p', '1440p', '4K']) expect(h).toContain(r);
    expect(h).toContain('Tier');
  });
});
