// QA 4.0: search.json and search-offers.json are joined by position, so they must come from one build.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PreparedIndex, SearchOffersFile } from '../../src/lib/search';
import { loadSearchFiles } from '../../src/lib/searchFiles';

const index = (builtAt: string): PreparedIndex => ({ builtAt, cats: [] });
const offers = (builtAt: string): SearchOffersFile => ({ builtAt, cats: {} });

describe('the search page\'s two files', () => {
  beforeEach(() => vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ builtAt: 'new', cats: {} })))));
  afterEach(() => vi.unstubAllGlobals());

  it('of one build are used as they are', async () => {
    const loadIndex = vi.fn(async () => index('a'));
    const loadOffers = vi.fn(async () => offers('a'));
    expect((await loadSearchFiles(loadIndex, loadOffers)).index.builtAt).toBe('a');
    expect(loadIndex).toHaveBeenCalledTimes(1);
    expect(fetch).not.toHaveBeenCalled();
  });
  it('of two builds are both asked for again, after the manifest', async () => {
    const files = await loadSearchFiles(async (fresh) => index(fresh ? 'new' : 'old'), async () => offers('new'));
    expect([files.index.builtAt, files.offers.builtAt]).toEqual(['new', 'new']);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
  it('still of two builds: an error, never one model\'s price under another', async () => {
    await expect(loadSearchFiles(async () => index('old'), async () => offers('new'))).rejects.toThrow();
  });
});
