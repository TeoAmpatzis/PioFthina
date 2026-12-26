// G9: a link with #section opened directly scrolls there once the page has drawn the section.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { scrollToHash } from '../../src/lib/scrollToHash';

afterEach(() => vi.unstubAllGlobals());

const page = (hash: string) => {
  const scrollIntoView = vi.fn();
  vi.stubGlobal('location', { hash });
  vi.stubGlobal('document', { getElementById: (id: string) => (id === 'prices' ? { scrollIntoView } : null) });
  return scrollIntoView;
};

describe('scrollToHash', () => {
  it('scrolls to the section the address names', () => {
    const scroll = page('#prices');
    scrollToHash();
    expect(scroll).toHaveBeenCalledOnce();
  });
  it('does nothing without an anchor, or with a broken or unknown one', () => {
    for (const hash of ['', '#', '#nothing', '#%E0%A4%A']) {
      const scroll = page(hash);
      expect(() => scrollToHash()).not.toThrow();
      expect(scroll).not.toHaveBeenCalled();
    }
  });
});
