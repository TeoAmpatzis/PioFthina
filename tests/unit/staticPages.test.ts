// Audit P3-009: every address gets its own title, description, canonical and preview tags without JavaScript.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { activeMoves, PAGE_GROUPS, productMoves, productPages, staticPages, withMeta } from '../../src/lib/staticPages';
import { CATEGORY_LIST } from '../../src/lib/routes';
import { sitemaps } from '../../src/lib/sitemap';
import type { ModelChunk } from '../../src/types';

const index = readFileSync('index.html', 'utf8');
const pages = staticPages(index);

describe('per-address pages', () => {
  it('categories and fixed pages get a file, models do not', () => {
    for (const p of ['gpu', 'monitor', 'builder', 'deals', 'guide', 'privacy', 'terms']) expect(pages[`${p}/index.html`]).toContain(`href="https://piofthina.gr/${p}"`);
    expect(pages['deals/index.html']).toContain('<title>Προσφορές τώρα — PioFthina</title>');
    expect(pages['guide/index.html']).toContain('<title>Οδηγός βήμα-βήμα — PioFthina</title>');
    expect(pages['terms/index.html']).toContain('<title>Όροι χρήσης — PioFthina</title>');
    expect(Object.keys(pages).filter((p) => p.split('/').length > 2)).toEqual([]);
    expect(pages['gpu/index.html']).not.toContain(index.match(/<title>[^<]*<\/title>/)![0]);
  });
  it('the home page, /search and /compare carry their own canonical', () => {
    expect(pages['index.html']).toContain('<link rel="canonical" href="https://piofthina.gr/" />');
    for (const p of ['search', 'compare']) expect(pages[`${p}/index.html`]).toContain(`<link rel="canonical" href="https://piofthina.gr/${p}" />`);
  });
  it('the home page and /parts link every category without JavaScript; only the home page states the WebSite', () => {
    for (const file of ['index.html', 'parts/index.html']) for (const c of CATEGORY_LIST) expect(pages[file].match(/<noscript>[\s\S]*<\/noscript>/)![0]).toContain(`<a href="/${c}">`);
    expect(pages['index.html']).toContain('"@type":"WebSite","name":"PioFthina","url":"https://piofthina.gr/"');
    expect(pages['parts/index.html']).not.toContain('application/ld+json');
  });
  it('/list is a page of its own and noindex; no other page is', () => {
    expect(pages['list/index.html']).toContain('<title>Η λίστα μου — PioFthina</title>');
    expect(pages['list/index.html']).toContain('<meta name="robots" content="noindex" />');
    for (const p of ['deals', 'guide', 'gpu', 'privacy', 'terms']) expect(pages[`${p}/index.html`]).not.toContain('name="robots"');
  });
  it('the rest of index.html is unchanged: same scripts, same length apart from the head values', () => {
    const html = pages['builder/index.html'];
    expect(html.match(/<script[\s\S]*?<\/script>/g)).toEqual(index.match(/<script[\s\S]*?<\/script>/g));
    expect(html.slice(html.indexOf('</head>'))).toBe(index.slice(index.indexOf('</head>')));
  });
  it('a category page adds its breadcrumbs, heading and links to its most listed models, and keeps the app scripts', () => {
    const model = (slug: string, n: number) => ({ chip: `${slug} <8GB>`, slug, listings: Array.from({ length: n }, () => ({ price: 100, source: 'skroutz' })) });
    const chunk = { models: { a: model('few', 1), b: model('many', 3), c: model('none', 0) } } as unknown as ModelChunk;
    const html = staticPages(index, [['gpu', [chunk]]])['gpu/index.html'];
    for (const script of index.match(/<script[\s\S]*?<\/script>/g)!) expect(html).toContain(script);
    expect(html).toContain('"@type":"BreadcrumbList"');
    const noscript = html.match(/<div id="root"><\/div>\s*<noscript>([\s\S]*?)<\/noscript>/)![1];
    expect(noscript).toContain('<h1>Κάρτες γραφικών</h1>');
    expect([...noscript.matchAll(/href="\/gpu\/([^"]+)"/g)].map((m) => m[1])).toEqual(['many', 'few']);
    expect(noscript).toContain('many &lt;8GB&gt;');
  });
  it('QA section 6 #11: no page, sitemap or robots.txt names the old address', () => {
    const maps = sitemaps({ gpu: [{ models: { a: { slug: 'a' } } } as unknown as ModelChunk] }, '2026-12-28T10:00:00Z');
    for (const [file, text] of Object.entries({ ...pages, ...maps, 'robots.txt': readFileSync('public/robots.txt', 'utf8') })) expect(text, file).not.toMatch(/vercel\.app|gpu-prices-gr/);
  });
  it('names are escaped', () => {
    const html = withMeta(index, { title: 'A "27" <b> & co', description: 'd', canonical: 'https://x/y' });
    expect(html).toContain('<title>A &quot;27&quot; &lt;b&gt; &amp; co</title>');
    expect(html).toContain('content="A &quot;27&quot; &lt;b&gt; &amp; co"');
  });
  it('a missing tag in index.html is an error, not a silent skip', () => {
    expect(() => withMeta(index.replace('property="og:url"', 'property="og:x"'), { title: 't', description: 'd', canonical: 'c' })).toThrow(/og:url/);
  });
});

describe('category moves', () => {
  it('redirects only when the new page exists and the old one does not; a malformed file gives none', () => {
    const pages = new Set(['/fan/a', '/fan/b', '/cooler/b']);
    expect(activeMoves({ '/cooler/a': '/fan/a', '/cooler/b': '/fan/b', '/cooler/c': '/fan/c', '/cooler/d e': '/fan/a', '/cooler/f': 3 }, pages)).toEqual({ '/cooler/a': '/fan/a' });
    for (const raw of [null, [], 'x', ['/fan/a']]) expect(activeMoves(raw, pages)).toEqual({});
  });
  it('goes straight to the last address: moves and renames in any order, many to one, never in circles', () => {
    const live = new Set(['/fan/c-120mm', '/gpu/x']);
    const moves = { '/cooler/a': '/fan/b', '/cooler/a2': '/fan/b', '/fan/b': '/fan/b2', '/fan/c120mm': '/gpu/x', '/fan/l1': '/fan/l2', '/fan/l2': '/fan/l1', '/cooler/z': '/fan/old' };
    const renames = { '/fan/b2': '/fan/c-120mm', '/fan/old': '/gpu/x' };
    const to = '/fan/c-120mm';
    expect(activeMoves(moves, live, renames)).toEqual({ '/cooler/a': to, '/cooler/a2': to, '/fan/b': to, '/cooler/z': '/gpu/x', '/fan/old': '/gpu/x' });
  });
  it('a page that was split leads to its category, only in the redirects: the app and the history take products', () => {
    const moves = { '/fan/mixed': '/fan', '/cooler/a': '/fan/mixed', '/cooler/b': '/fan/b', '/fan/x': '/nothing', '/fan/b': '/fan' };
    const active = activeMoves(moves, new Set(['/fan/b']));
    expect(active).toEqual({ '/fan/mixed': '/fan', '/cooler/a': '/fan', '/cooler/b': '/fan/b' });
    expect(productMoves(active)).toEqual({ '/cooler/b': '/fan/b' });
  });
});

describe('model pages', () => {
  const chunk = { models: { a: { chip: 'RTX 5070 12GB', slug: 'rtx-5070-12gb', listings: [{ price: 650.5, source: 'skroutz' }] }, gone: { chip: 'Gone', slug: 'gone', listings: [] } } } as unknown as ModelChunk;

  it('one file per model with a listing, with its own title and canonical address', () => {
    const pages = productPages(readFileSync('index.html', 'utf8'), 'gpu', [chunk]);
    expect(pages.map(([file]) => file)).toEqual(['gpu/rtx-5070-12gb.html']);
    expect(pages[0][1]).toContain('<title>RTX 5070 12GB — Τιμές Καρτών Γραφικών — PioFthina</title>');
    expect(pages[0][1]).toContain('<link rel="canonical" href="https://piofthina.gr/gpu/rtx-5070-12gb" />');
  });

  it('carries Product and BreadcrumbList JSON-LD, and the price per source without JavaScript', () => {
    const odd = { models: { a: { chip: 'X </script> 8GB', slug: 'x', listings: [{ price: 650.5, source: 'skroutz' }, { price: 700, source: 'skroutz' }, { price: 640, source: 'bestprice' }] } } } as unknown as ModelChunk;
    const html = productPages(index, 'gpu', [odd])[0][1];
    const [product, crumbs] = JSON.parse(html.match(/<script type="application\/ld\+json" data-jsonld>([\s\S]*?)<\/script>/)![1]);
    expect(product).toMatchObject({ '@type': 'Product', name: 'X </script> 8GB', offers: { lowPrice: 640, highPrice: 700, offerCount: 2 } });
    expect(crumbs.itemListElement.map((c: { item: string }) => c.item)).toEqual(['https://piofthina.gr/', 'https://piofthina.gr/parts', 'https://piofthina.gr/gpu', 'https://piofthina.gr/gpu/x']);
    expect(html.match(/<noscript>[\s\S]*<\/noscript>/)![0]).toMatch(/BestPrice: 640[\s\S]*Skroutz: 650/);
  });

  // A category on an extra Worker also needs the main site's fallback and that Worker's config.
  it('every split category has a fallback rewrite and a wrangler config naming its route', () => {
    const redirects = readFileSync('public/_redirects', 'utf8').replace(/\r\n/g, '\n').split('\n');
    const split = Object.values(PAGE_GROUPS).flat();
    expect(redirects.filter((l) => l && !l.startsWith('#')).sort()).toEqual(split.map((c) => `/${c}/* / 200`).sort());
    for (const [group, cats] of Object.entries(PAGE_GROUPS)) {
      const config = readFileSync(`wrangler.${group}.jsonc`, 'utf8');
      expect(config).toContain(`"directory": "./dist-pages/${group}"`);
      for (const c of cats) {
        expect(CATEGORY_LIST).toContain(c);
        expect(config).toContain(`/${c}/*`);
      }
    }
  });
});
