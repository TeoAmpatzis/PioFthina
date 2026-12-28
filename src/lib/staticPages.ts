// One HTML file per address (audit P3-009): crawlers and link previews that run no JavaScript get each page's own
// title, description, canonical address and preview tags. The file is index.html with a different <head>; the app
// starts from it exactly as from index.html, and every model address gets its own file too (productPages).
// Home, /parts, categories and models also carry, in a <noscript> the app never shows, the page's heading, prices and links (QA H1),
// and their JSON-LD where they have one.
import { CATEGORY_LIST, INFO_PAGES } from './routes';
import { formatPrice } from './format';
import { jsonLdText, pageMeta, productJsonLd, type Meta } from './pageMeta';
import { SOURCES } from './sources';
import { tr } from './text';
import { CATS } from '../shell/nav';
import { PAGE } from '../shell/texts';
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

const ROOT = '<div id="root"></div>';
/** `html` (withMeta) with the page's JSON-LD in the head and `body` after the app's root. Neither changes what a browser with JavaScript shows. */
function withContent(html: string, meta: Meta, h1: string, body: string, product?: object): string {
  if (!html.includes(ROOT)) throw new Error('staticPages: index.html has no empty #root');
  const crumbs = (meta.crumbs ?? []).map((c) => (c.href ? `<a href="${esc(c.href)}">${esc(c.label)}</a>` : esc(c.label))).join(' / ');
  const ld = jsonLdText(meta, product);
  // `data-jsonld`: the app replaces this script with its own (pageMeta.ts applyMeta).
  if (ld) html = html.replace('</head>', () => `  <script type="application/ld+json" data-jsonld>${ld}</script>\n  </head>`);
  return html.replace(ROOT, () => `${ROOT}\n    <noscript>${crumbs && `<nav>${crumbs}</nav>`}<h1>${esc(h1)}</h1><p>${esc(meta.description)}</p>${body}</noscript>`);
}
const list = (items: string[]) => (items.length ? `<ul>${items.map((i) => `<li>${i}</li>`).join('')}</ul>` : '');

/** Every category and main page, linked from the home page's and /parts' <noscript>. */
const siteLinks = () =>
  list([
    ...CATEGORY_LIST.map((c) => `<a href="/${c}">${esc(tr('el', CATS[c].name))}</a>`),
    ...(['parts', 'builder', 'deals', 'guide', ...INFO_PAGES] as const).map((p) => `<a href="/${p}">${esc(tr('el', PAGE[p].title))}</a>`),
  ]);

/** A category's most listed models, linked from its page's <noscript>. */
const TOP_MODELS = 40;
const topModels = (cat: Category, chunks: ModelChunk[]) =>
  list(
    chunks
      .flatMap((c) => Object.values(c.models))
      .filter((e) => e.listings.length)
      .sort((a, b) => b.listings.length - a.listings.length || a.slug.localeCompare(b.slug))
      .slice(0, TOP_MODELS)
      .map((e) => `<a href="/${cat}/${esc(e.slug)}">${esc(e.chip)}</a>: ${formatPrice(modelMetaData(e).low, 'el')}`),
  );

/** The cheapest price per source, cheapest first. */
function sourcePrices(e: ModelEntry): string {
  const low = new Map<ModelEntry['listings'][number]['source'], number>();
  for (const l of e.listings) low.set(l.source, Math.min(l.price, low.get(l.source) ?? Infinity));
  return list([...low].sort((a, b) => a[1] - b[1]).map(([s, price]) => `${esc(SOURCES[s].label)}: ${formatPrice(price, 'el')}`));
}

/** What a model page's head says (the Worker builds it on request). */
export function modelMetaData(e: ModelEntry) {
  const prices = e.listings.map((l) => l.price);
  return { name: e.chip, low: Math.min(...prices), high: Math.max(...prices), shops: new Set(e.listings.map((l) => l.source)).size };
}

/** file name in dist → HTML, for the home page and every category and fixed page (Greek: the default language). `chunksOf`: the models each category's page links. */
export function staticPages(indexHtml: string, chunksOf: [Category, ModelChunk[]][] = []): Record<string, string> {
  const files: Record<string, string> = {};
  for (const page of [...CATEGORY_LIST, 'builder', 'parts', 'deals', 'list', 'guide', 'search', 'compare', ...INFO_PAGES]) files[`${page}/index.html`] = withMeta(indexHtml, pageMeta(`/${page}`, 'el'));
  for (const cat of CATEGORY_LIST) {
    const meta = pageMeta(`/${cat}`, 'el');
    files[`${cat}/index.html`] = withContent(files[`${cat}/index.html`], meta, tr('el', CATS[cat].name), topModels(cat, chunksOf.find(([c]) => c === cat)?.[1] ?? []));
  }
  const parts = pageMeta('/parts', 'el');
  files['parts/index.html'] = withContent(files['parts/index.html'], parts, tr('el', PAGE.parts.title), siteLinks());
  const home = pageMeta('/', 'el');
  files['index.html'] = withContent(withMeta(indexHtml, home), home, tr('el', PAGE.home.title), siteLinks());
  return files;
}

/** Cloudflare takes 20,000 files per Worker and the model pages are ~40,000: these categories' pages go to their own
 * assets-only Workers (wrangler.<group>.jsonc, routes /<cat>/*), written to dist-pages/<group>. The rest stay in dist. */
export const PAGE_GROUPS: Record<string, Category[]> = { headphones: ['headphones'], mice: ['mouse', 'mousepad'], screens: ['laptops', 'monitor'] };

/** The category moves (scraper/category_moves.json: old address -> new) to redirect in this build: only those whose new
 * page exists and whose old page does not. Cloudflare follows a redirect even when the old page's file is there. */
export function activeMoves(raw: unknown, pages: ReadonlySet<string>): Record<string, string> {
  const address = /^\/[\w-]+\/[\w.-]+$/; // nothing that could break a line of _redirects
  return Object.fromEntries(Object.entries((raw ?? {}) as Record<string, string>).filter(([from, to]) => address.test(from) && address.test(to) && pages.has(to) && !pages.has(from)));
}

/** `<cat>/<slug>.html` (served at /<cat>/<slug>) → HTML, for every model of the chunks that has a listing. */
export function productPages(indexHtml: string, cat: Category, chunks: ModelChunk[]): [string, string][] {
  return chunks.flatMap((c) =>
    Object.values(c.models)
      .filter((e) => e.listings.length)
      .map((e): [string, string] => {
        const data = modelMetaData(e);
        const meta = pageMeta(`/${cat}/${e.slug}`, 'el', data);
        return [`${cat}/${e.slug}.html`, withContent(withMeta(indexHtml, meta), meta, e.chip, sourcePrices(e), productJsonLd(meta, data))];
      }),
  );
}
