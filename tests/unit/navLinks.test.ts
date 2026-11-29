import { describe, expect, it } from 'vitest';
import { NAV } from '../../src/shell/navLinks';
import { APP_SEGMENTS, matchRoute } from '../../src/lib/routes';

describe('header links', () => {
  it('every enabled link opens a page of this build, never the 404', () => {
    for (const l of NAV.filter((n) => n.enabled)) expect(matchRoute(new URL(l.href, 'https://x.test').pathname).kind).not.toBe('notFound');
  });
  it('the guide and the builder are always there', () => {
    expect(NAV.filter((n) => n.enabled).map((n) => n.id)).toEqual(expect.arrayContaining(['guide', 'builder']));
  });
  it('the guide opens /guide once that page exists, until then the builder start screen', () => {
    const guide = NAV.find((n) => n.id === 'guide')!;
    expect(guide.href).toBe((APP_SEGMENTS as readonly string[]).includes('guide') ? '/guide' : '/builder?step=use&guide=1');
  });
  it('deals and list are enabled only when their route exists', () => {
    for (const id of ['deals', 'list'] as const) expect(NAV.find((n) => n.id === id)!.enabled).toBe((APP_SEGMENTS as readonly string[]).includes(id));
  });
});
