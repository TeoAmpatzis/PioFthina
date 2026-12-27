// QA 4.0: list.v2.json and home.json are asked for with the manifest's `builtAt` as `?v=`, like the model chunks.
import { afterEach, describe, expect, it, vi } from 'vitest';

const OLD = '2026-12-27T10:41:00.000Z';
const NEW = '2026-12-27T10:51:00.000Z';
const list = (builtAt: string) => ({ v: 2, builtAt, updatedAt: builtAt, sources: {}, cols: [], rows: [], hist: {}, histBase: '2026-01-01', imported: {} });

/** `manifests`: the builtAt of each manifest answer in turn (null = 503); `file`: the builtAt of the data answered for a URL. */
function serve(manifests: (string | null)[], file: (url: string) => string | null) {
  const urls: string[] = [];
  let n = 0;
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    urls.push(url);
    if (url === '/data/manifest.json') {
      const builtAt = manifests[Math.min(n++, manifests.length - 1)];
      return builtAt ? new Response(JSON.stringify({ builtAt, cats: {} })) : new Response('', { status: 503 });
    }
    const builtAt = file(url); // null = 503
    if (builtAt === null) return new Response('', { status: 503 });
    return new Response(JSON.stringify(url.includes('home.json') ? { builtAt } : list(builtAt)));
  }));
  return urls;
}

const FILES: [string, string, () => Promise<{ builtAt: string }>][] = [
  ['list', '/data/gpu/list.v2.json', async () => (await import('../../src/lib/data')).loadData('gpu')],
  ['home', '/data/home.json', async () => (await import('../../src/lib/homeData')).loadHome()],
];

describe.each(FILES)('%s file version', (_name, path, load) => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules(); // the manifest and the files are memoised per visit
  });

  it('is asked for with ?v=<builtAt>, once', async () => {
    const urls = serve([NEW], () => NEW);
    await load();
    await load();
    expect(urls).toEqual(['/data/manifest.json', `${path}?v=${NEW}`]);
  });

  it('of a newer build: reads the manifest again and the file once more', async () => {
    const urls = serve([OLD, NEW], () => NEW);
    expect((await load()).builtAt).toBe(NEW);
    expect(urls).toEqual(['/data/manifest.json', `${path}?v=${OLD}`, '/data/manifest.json', `${path}?v=${NEW}`]);
  });

  it('still different after the retry: shown as it is, no loop', async () => {
    const stale = '2026-12-27T09:00:00.000Z';
    const urls = serve([OLD, NEW], () => stale);
    expect((await load()).builtAt).toBe(stale);
    expect(urls).toHaveLength(4);
  });

  it('older than a manifest that has not changed: the same URL is not asked for again', async () => {
    const urls = serve([NEW], () => OLD);
    expect((await load()).builtAt).toBe(OLD);
    expect(urls).toEqual(['/data/manifest.json', `${path}?v=${NEW}`, '/data/manifest.json']);
  });

  it('with no manifest: the plain URL, as before', async () => {
    const urls = serve([null], () => NEW);
    expect((await load()).builtAt).toBe(NEW);
    expect(urls).toEqual(['/data/manifest.json', path]);
  });
});

// index.html preloads the plain monitor list (its script is hashed in the CSP, so it can't name the build).
describe('a list the page already preloaded', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });
  const path = '/data/monitor/list.v2.json';
  const load = async (manifests: (string | null)[], file: (url: string) => string | null) => {
    const urls = serve(manifests, file);
    vi.stubGlobal('document', { querySelector: (q: string) => (q === `link[rel="preload"][href="${path}"]` ? {} : null) });
    const data = await import('../../src/lib/data');
    const got = await data.loadData('monitor');
    return { urls: [...urls].sort(), builtAt: got.builtAt, used: data.listUrlOf('monitor') };
  };

  it('of the manifest\'s build: that request is the only one', async () => {
    expect(await load([NEW], () => NEW)).toEqual({ urls: [path, '/data/manifest.json'].sort(), builtAt: NEW, used: path });
  });

  it('of an older build: asked for again with ?v=', async () => {
    const r = await load([NEW], (url) => (url === path ? OLD : NEW));
    expect(r).toEqual({ urls: [path, `${path}?v=${NEW}`, '/data/manifest.json'].sort(), builtAt: NEW, used: `${path}?v=${NEW}` });
  });

  it('that failed: the ?v= URL is tried', async () => {
    const r = await load([NEW], (url) => (url === path ? null : NEW));
    expect([r.builtAt, r.used]).toEqual([NEW, `${path}?v=${NEW}`]);
  });

  it('with no manifest: used as it is', async () => {
    expect((await load([null], () => OLD)).builtAt).toBe(OLD);
  });
});

it('the facet worker asks for the URL the page\'s list came from, so the HTTP cache answers', async () => {
  const { createFacetHandler } = await import('../../src/lib/facets');
  const load = vi.fn(async () => list(NEW) as never);
  const handle = createFacetHandler(load);
  await handle({ id: 1, cat: 'monitor', version: NEW, url: '/data/monitor/list.v2.json', filters: {} as never, hidden: null });
  await handle({ id: 2, cat: 'gpu', version: NEW, filters: {} as never, hidden: null });
  expect(load.mock.calls).toEqual([['monitor', '/data/monitor/list.v2.json'], ['gpu', `/data/gpu/list.v2.json?v=${NEW}`]]);
});
