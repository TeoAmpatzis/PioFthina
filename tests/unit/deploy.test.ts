// After a deploy an open tab recovers by itself (QA 4.0): fresh manifest, one silent retry, one reload per new build.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { modelChunkOf, modelChunkPath } from '../../src/lib/modelData';
import { slugLookup } from '../../src/lib/slug';
import { isNewBuild } from '../../src/lib/updates';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

/** A page of build `pageId` (null: its HTML has no tag) while the site serves build `liveId` (null: offline). */
function browser({ pageId = 'a', liveId = 'b', storage = true }: { pageId?: string | null; liveId?: string | null; storage?: boolean } = {}) {
  const store = new Map<string, string>();
  const reload = vi.fn();
  vi.stubGlobal('document', { querySelector: () => (pageId === null ? null : { content: pageId }) });
  vi.stubGlobal('location', { reload });
  vi.stubGlobal('sessionStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (!storage) throw new Error('private mode');
      store.set(k, v);
    },
  });
  vi.stubGlobal('fetch', async () => {
    if (liveId === null) throw new TypeError('offline');
    return { ok: true, json: async () => ({ id: liveId }) };
  });
  return reload;
}

const load = () => import('../../src/lib/reloadIfNewBuild');

describe('reloadIfNewBuild', () => {
  it('reloads once per new build, however many things failed', async () => {
    const reload = browser();
    const { reloadIfNewBuild } = await load();
    await reloadIfNewBuild();
    await reloadIfNewBuild();
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['the same build is live', { liveId: 'a' }],
    ['the visitor is offline', { liveId: null }],
    ['the page has no build tag', { pageId: null }],
    ['storage cannot guard against a loop', { storage: false }],
  ])('does not reload when %s', async (_why, state) => {
    const reload = browser(state);
    await (await load()).reloadIfNewBuild();
    expect(reload).not.toHaveBeenCalled();
  });

  it('a data file of another build asks for the reload', async () => {
    const reload = browser();
    const { requireBuild } = await import('../../src/lib/builderIndex');
    expect(() => requireBuild({ builtAt: 'new' }, 'old')).toThrow();
    await vi.waitFor(() => expect(reload).toHaveBeenCalledTimes(1));
  });
});

it('a page that does not know its build reports no update', () => {
  expect(isNewBuild('', 'b')).toBe(false);
});

describe('after a data deploy', () => {
  const OLD = '2026-12-24T08:00:00.000Z';
  const NEW = '2026-12-24T11:00:00.000Z';

  it('manifest.json and the builder index are always revalidated', async () => {
    const modes: Record<string, RequestCache | undefined> = {};
    vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
      modes[url] = init?.cache;
      return { ok: true, json: async () => ({ builtAt: NEW }) };
    });
    await (await import('../../src/lib/manifest')).loadManifest();
    await (await import('../../src/lib/builderIndex')).loadIndex();
    expect(modes).toEqual({ '/data/manifest.json': 'no-cache', '/data/builder/index.json': 'no-cache' });
  });

  it('a product page with the old manifest reads it again and opens', async () => {
    const slug = 'rtx-5070-12gb';
    const entry = { key: 'RTX 5070 12GB', slug };
    const chunk = { builtAt: NEW, models: { [slug]: entry }, sources: {} };
    const path = `/${modelChunkPath('gpu', modelChunkOf(slugLookup('gpu', slug)))}`;
    let manifestReads = 0;
    vi.stubGlobal('fetch', async (url: string) => ({
      ok: url === '/data/manifest.json' || url.startsWith(path),
      json: async () => (url === '/data/manifest.json' ? { builtAt: manifestReads++ ? NEW : OLD } : chunk),
    }));
    const { loadModel } = await import('../../src/lib/modelData');
    expect(await loadModel('gpu', slug)).toEqual(entry);
    expect(manifestReads).toBe(2);
  });
});
