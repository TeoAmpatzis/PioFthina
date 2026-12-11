// The scroll lock keeps the page where it is when the scrollbar disappears (no sideways jump), and nests.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { lockScroll } from '../../src/lib/scrollLock';

const body = { style: { overflow: '', paddingRight: '' } };
const setup = (barPx: number) => {
  vi.stubGlobal('document', { body, documentElement: { clientWidth: 1000 - barPx } });
  vi.stubGlobal('window', { innerWidth: 1000 });
  vi.stubGlobal('getComputedStyle', () => ({ paddingRight: body.style.paddingRight || '0px' }));
};
beforeEach(() => {
  body.style.overflow = '';
  body.style.paddingRight = '';
});
afterEach(() => vi.unstubAllGlobals());

describe('lockScroll', () => {
  it('pads the page by the scrollbar width, then restores it', () => {
    setup(10);
    const unlock = lockScroll();
    expect(body.style.overflow).toBe('hidden');
    expect(body.style.paddingRight).toBe('10px');
    unlock();
    expect(body.style.overflow).toBe('');
    expect(body.style.paddingRight).toBe('');
  });

  it('adds no padding with overlay scrollbars (phones)', () => {
    setup(0);
    const unlock = lockScroll();
    expect(body.style.paddingRight).toBe('');
    unlock();
  });

  it('nested locks release together, and a second release does nothing', () => {
    setup(10);
    const a = lockScroll();
    const b = lockScroll();
    a();
    a();
    expect(body.style.overflow).toBe('hidden');
    b();
    expect(body.style.overflow).toBe('');
    expect(body.style.paddingRight).toBe('');
  });
});
