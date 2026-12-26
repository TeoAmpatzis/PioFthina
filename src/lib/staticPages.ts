// One HTML file per address (audit P3-009): crawlers and link previews that run no JavaScript get each page's own
// title, description, canonical address and preview tags. The file is index.html with a different <head>; the app
// starts from it exactly as from index.html, and every model address gets its own file too (productPages). /search and
// /compare get index.html unchanged.
import { CATEGORY_LIST, INFO_PAGES } from './routes';
import { pageMeta, type Meta } from './pageMeta';
import type { Category, ModelChunk, ModelEntry } from '../types';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** index.html with `meta` in its head. Throws when a tag it must replace is missing, so a change to index.html can't silently stop this. */
export function withMeta(html: string, meta: Meta): string {
  const content = (selector: string, value: string) => {
    const tag = new RegExp(`(<meta ${selector} content=")[^"]*(")`);
    if (!tag.test(html)) throw new Error(`staticPages: index.html has no <meta ${selector}>`);
    html = html.replace(tag, (_, a: string, b: string) => a + esc(value) + b);
  };
  if (!/<title>[^<]*<\/title>/.test(html)) throw new Error('staticPages: index.html has no <title>');
  html = html.replace(/<title>[^<]*<\/title>/, () => `<title>${esc(meta.title)}</title>\n    <link rel="canonical" href="${esc(meta.canonical)}" />`);
  content('name="description"', meta.description);
  content('property="og:url"', meta.canonical);
  for (const p of ['property="og:title"', 'name="twitter:title"']) content(p, meta.title);
  for (const p of ['property="og:description"', 'name="twitter:description"']) content(p, meta.description);
  if (meta.noindex) {
    if (!html.includes('</head>')) throw new Error('staticPages: index.html has no </head>');
    html = html.replace('</head>', () => '  <meta name="robots" content="noindex" />\n  </head>');
  }
  return html;
}

/** What a model page's head says (the Worker builds it on request). */
export function modelMetaData(e: ModelEntry) {
  const prices = e.listings.map((l) => l.price);
  return { name: e.chip, low: Math.min(...prices), high: Math.max(...prices), shops: new Set(e.listings.map((l) => l.source)).size };
}

/** file name in dist → HTML, for every category and fixed page (Greek: the default language).
 * /search and /compare are index.html itself. */
export function staticPages(indexHtml: string): Record<string, string> {
  const files: Record<string, string> = {};
  for (const page of [...CATEGORY_LIST, 'builder', 'parts', 'deals', 'list', 'guide', ...INFO_PAGES]) files[`${page}/index.html`] = withMeta(indexHtml, pageMeta(`/${page}`, 'el'));
  files['search/index.html'] = files['compare/index.html'] = indexHtml;
  return files;
}

/** Cloudflare takes 20,000 files per Worker and the model pages are ~40,000: these categories' pages go to their own
 * assets-only Workers (wrangler.<group>.jsonc, routes /<cat>/*), written to dist-pages/<group>. The rest stay in dist. */
export const PAGE_GROUPS: Record<string, Category[]> = { headphones: ['headphones'], mice: ['mouse', 'mousepad'], screens: ['laptops', 'monitor'] };

/** `<cat>/<slug>.html` (served at /<cat>/<slug>) → HTML, for every model of the chunks that has a listing. */
export function productPages(indexHtml: string, cat: Category, chunks: ModelChunk[]): [string, string][] {
  return chunks.flatMap((c) =>
    Object.values(c.models)
      .filter((e) => e.listings.length)
      .map((e): [string, string] => [`${cat}/${e.slug}.html`, withMeta(indexHtml, pageMeta(`/${cat}/${e.slug}`, 'el', modelMetaData(e)))]),
  );
}
