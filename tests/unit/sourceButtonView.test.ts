import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { BaseListing } from '../../src/types';
import { SHOP_REL, SourceButton } from '../../src/ui/SourceButton';

const lang = vi.hoisted(() => ({ v: 'en' }));
vi.mock('../../src/lib/i18n', async (original) => ({ ...await original<typeof import('../../src/lib/i18n')>(), useLang: () => lang.v }));

const listing = { id: 'skroutz:1', source: 'skroutz' } as BaseListing;
const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();
const html = (url: string | null, checked: string | null, primary = false) =>
  renderToStaticMarkup(createElement(SourceButton, { listing, url, checked, primary }));

describe('SourceButton', () => {
  it('English label, new tab, rel, age line', () => {
    lang.v = 'en';
    const h = html('https://shop.test/p', hoursAgo(2));
    expect(h).toContain('aria-label="See on Skroutz"');
    expect(h).toContain('target="_blank"');
    expect(h).toContain(`rel="${SHOP_REL}"`);
    expect(h).toMatch(/price 2 hours ago/);
    expect(h).toContain('aria-describedby=');
  });
  it('Greek label and age', () => {
    lang.v = 'el';
    const h = html('https://shop.test/p', hoursAgo(2));
    expect(h).toContain('aria-label="Δες στο Skroutz"');
    expect(h).toMatch(/τιμή πριν από 2 ώρες/);
    expect(h).not.toMatch(/Αγόρασε|Πήγαινε|Στο κατάστημα/);
  });
  it('primary vs secondary style', () => {
    expect(html('https://x.test', null, true)).toContain('ui-btn--primary');
    expect(html('https://x.test', null)).toContain('ui-btn--secondary');
  });
  it('stale price uses the warning colour, fresh does not', () => {
    expect(html('https://x.test', hoursAgo(30))).toContain('text-warning-fg');
    expect(html('https://x.test', hoursAgo(2))).not.toContain('text-warning-fg');
  });
  it('icon is decorative, both states keep the 44 px height class', () => {
    for (const h of [html('https://x.test', null), html(null, null)]) {
      expect(h).toMatch(/<svg[^>]*aria-hidden="true"/);
      expect(h).toContain('min-h-11');
    }
  });
  it('unknown check time renders the dash form', () => {
    lang.v = 'en';
    expect(html('https://x.test', null)).toContain('price —');
    lang.v = 'el';
    expect(html('https://x.test', null)).toContain('τιμή —');
  });
  it('no url: disabled, aria-disabled, no href, no target', () => {
    const h = html(null, hoursAgo(2));
    expect(h).toContain('disabled=""');
    expect(h).toContain('aria-disabled="true"');
    expect(h).not.toMatch(/href=|target=/);
  });
});
