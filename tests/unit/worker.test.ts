// The Cloudflare Worker: model pages filled on request, app addresses, real 404s.
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import worker from '../../worker/index';
import { modelChunkOf, modelChunkPath } from '../../src/lib/modelData';
import { slugLookup } from '../../src/lib/slug';

const index = readFileSync('index.html', 'utf8');
const slug = 'rtx-5070-12gb';
const chunk = { models: { [slug]: { chip: 'RTX 5070 12GB', slug, listings: [{ price: 650.5, source: 'skroutz' }] }, gone: { chip: 'Gone', slug: 'gone', listings: [] } } };
const files: Record<string, string> = { '/': index, '/404': 'not found page', [`/${modelChunkPath('gpu', modelChunkOf(slug))}`]: JSON.stringify(chunk) };
// A case's chunk key is not its slug (slugLookup drops the dashes).
const caseSlug = 'akasa-turing-fx-nuc';
const caseKey = slugLookup('case', caseSlug);
files[`/${modelChunkPath('case', modelChunkOf(caseKey))}`] = JSON.stringify({ models: { [caseKey]: { chip: 'Akasa Turing FX', slug: caseSlug, listings: [{ price: 100, source: 'skroutz' }] } } });
const env = { ASSETS: { fetch: async (u: URL) => new Response(files[u.pathname] ?? null, { status: u.pathname in files ? 200 : 404, headers: { etag: '"x"' } }) } };
const get = (path: string) => worker.fetch(new Request(`https://piofthina.gr${path}`), env);

describe('worker', () => {
  it('fills the head of a model page', async () => {
    const r = await get(`/gpu/${slug}?utm=1`);
    expect(r.status).toBe(200);
    expect(r.headers.get('etag')).toBeNull();
    const html = await r.text();
    expect(html).toContain('<title>RTX 5070 12GB — Τιμές Καρτών Γραφικών — PioFthina</title>');
    expect(html).toContain(`<link rel="canonical" href="https://piofthina.gr/gpu/${slug}" />`);
  });
  it('finds a model by the lookup form of its slug, and names its canonical address', async () => {
    for (const path of [`/case/${caseSlug}`, '/case/Akasa-Turing-FX-NUC']) {
      const r = await get(path);
      expect(r.status).toBe(200);
      expect(await r.text()).toContain(`<link rel="canonical" href="https://piofthina.gr/case/${caseSlug}" />`);
    }
  });
  it.each(['/gpu/nope', '/gpu/gone', '/gpu/__proto__', '/gpu/a/b', '/nope', '/data/x.json'])('%s is a 404', async (path) => {
    const r = await get(path);
    expect(r.status).toBe(404);
    expect(await r.text()).toBe('not found page');
  });
  it('serves the app at an address with no file', async () => expect(await (await get('/compare')).text()).toBe(index));
  it('serves product photos from the images site', async () => {
    const remote = vi.fn(async (_: string) => new Response('webp'));
    vi.stubGlobal('fetch', remote);
    const r = await get('/img/gpu/abc-96.webp');
    expect(remote).toHaveBeenCalledWith('https://teoampatzis.github.io/PioFthina-Images/img/gpu/abc-96.webp');
    expect(r.headers.get('cache-control')).toBe('public, max-age=86400');
    expect(r.headers.get('x-content-type-options')).toBe('nosniff');
    vi.unstubAllGlobals();
  });
  it('drops a trailing slash, staying on this site', async () => {
    expect((await get(`/gpu/${slug}/`)).headers.get('location')).toBe(`https://piofthina.gr/gpu/${slug}`);
    expect((await get('//evil.example/')).headers.get('location')).toBe('https://piofthina.gr/evil.example');
  });
});
