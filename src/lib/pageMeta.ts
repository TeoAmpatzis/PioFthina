// Per-page <title>, description and canonical address (SEO phase 1), and a model page's Product JSON-LD (phase 2).
import { catCrumbs } from '../shell/nav';
import { CAT_PAGE, PAGE } from '../shell/texts';
import { matchRoute } from './routes';
import { tr, type Lang } from './text';
import type { Crumb } from '../ui/nav';

export const SITE = 'https://piofthina.gr';
const SITE_DESC: Record<Lang, string> = {
  el: 'Σύγκριση τιμών για κάρτες γραφικών, επεξεργαστές, μητρικές, μνήμες RAM, SSD, τροφοδοτικά, κουτιά και ψύξη από Skroutz, BestPrice, Shopflix, e-shop.gr και άλλα ελληνικά καταστήματα, με ιστορικό τιμών και συναρμολόγηση PC.',
  en: 'Price comparison for graphics cards, processors, motherboards, RAM, SSDs, power supplies, cases and cooling from Skroutz, BestPrice, Shopflix, e-shop.gr and other Greek shops, with price history and a PC builder.',
};

export type ModelMeta = { name: string; low: number; high?: number; shops: number };
/** `noindex`: a personal page (/list) that crawlers must not keep: staticPages writes the tag, applyMeta sets it. */
export type Meta = { title: string; description: string; canonical: string; noindex?: boolean; /** The page's own breadcrumbs, for the BreadcrumbList. */ crumbs?: Crumb[] };

const eur = (n: number, lang: Lang) => n.toLocaleString(lang === 'el' ? 'el-GR' : 'en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Title, description and canonical of the page at `path` (query and hash ignored); `data` names a model page's model. */
export function pageMeta(path: string, lang: Lang, data?: ModelMeta): Meta {
  const pathname = path.split(/[?#]/)[0];
  const route = matchRoute(pathname);
  const canonical = SITE + (pathname.replace(/\/+$/, '') || '/');
  if (route.kind === 'model' && data) {
    const shops = lang === 'el' ? `${data.shops} ${data.shops === 1 ? 'κατάστημα' : 'καταστήματα'}` : `${data.shops} ${data.shops === 1 ? 'shop' : 'shops'}`;
    return {
      title: `${data.name} — ${tr(lang, CAT_PAGE[route.cat].title)} — PioFthina`, // the category says what a bare "1000W" is (audit F-04)
      description:
        lang === 'el'
          ? `${data.name}: χαμηλότερη τιμή ${eur(data.low, lang)} € σε ${shops}. Ιστορικό τιμών και σύγκριση στο PioFthina.`
          : `${data.name}: lowest price €${eur(data.low, lang)} across ${shops}. Price history and comparison on PioFthina.`,
      canonical,
      crumbs: catCrumbs(lang, route.cat, data.name),
    };
  }
  const page = route.kind === 'category' || route.kind === 'model' ? CAT_PAGE[route.cat] : route.kind === 'info' ? PAGE[route.page] : PAGE[route.kind];
  const query = new URLSearchParams(path.split('#')[0].split('?')[1]);
  const n = route.kind === 'category' ? Number(query.get('page')) : 0;
  const q = route.kind === 'search' ? query.get('q')?.trim() : '';
  // The canonical stays the bare page, with no page number or search words.
  const title = (q ? `${q} — ` : '') + tr(lang, page.title) + (n >= 2 ? (lang === 'el' ? ` — σελίδα ${n}` : ` — page ${n}`) : '');
  return {
    title: route.kind === 'home' ? `PioFthina — ${title}` : `${title} — PioFthina`,
    description: page.subtitle && route.kind !== 'home' ? tr(lang, page.subtitle) : SITE_DESC[lang],
    canonical,
    ...(route.kind === 'list' ? { noindex: true } : {}),
    ...(route.kind === 'category' ? { crumbs: catCrumbs(lang, route.cat) } : {}),
  };
}

/** The page's JSON-LD as script text: `product` (a model page), its breadcrumbs and, on the home page, the WebSite (Google's site name); null when it has none. `<` is escaped, so a name can't close the script. */
export function jsonLdText(meta: Meta, product?: object): string | null {
  const crumbs = meta.crumbs && {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: meta.crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.label, item: c.href ? SITE + c.href : meta.canonical })),
  };
  const site = meta.canonical === `${SITE}/` && { '@context': 'https://schema.org', '@type': 'WebSite', name: 'PioFthina', url: meta.canonical };
  const all = [product, crumbs, site].filter(Boolean);
  return all.length ? JSON.stringify(all).replace(/</g, '\\u003c') : null;
}

/** schema.org Product with an AggregateOffer for a model page. */
export function productJsonLd(meta: Meta, data: ModelMeta, image?: string) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: data.name,
    url: meta.canonical,
    ...(image ? { image } : {}),
    offers: {
      '@type': 'AggregateOffer',
      priceCurrency: 'EUR',
      lowPrice: data.low,
      highPrice: data.high ?? data.low,
      offerCount: data.shops,
    },
  };
}

function setHead(selector: string, make: () => HTMLElement, attr: string, value: string) {
  const el = document.head.querySelector<HTMLElement>(selector) ?? document.head.appendChild(make());
  el.setAttribute(attr, value);
}

/** Writes the meta into the document head; `ld` = a model page's Product, written with the breadcrumbs as one JSON-LD script (a page with neither has none); `noindex` marks a gone product. */
export function applyMeta(meta: Meta, ld?: object, noindex = false) {
  document.title = meta.title;
  // A product that is no longer sold answers HTTP 200 on static hosting: tell crawlers not to keep the address.
  document.head.querySelector('meta[name="robots"]')?.remove();
  if (noindex || meta.noindex) document.head.appendChild(Object.assign(document.createElement('meta'), { name: 'robots', content: 'noindex' }));
  setHead('meta[name="description"]', () => Object.assign(document.createElement('meta'), { name: 'description' }), 'content', meta.description);
  setHead('link[rel="canonical"]', () => Object.assign(document.createElement('link'), { rel: 'canonical' }), 'href', meta.canonical);
  document.head.querySelector('script[data-jsonld]')?.remove();
  const text = noindex ? null : jsonLdText(meta, ld);
  if (text) {
    const s = document.createElement('script');
    s.type = 'application/ld+json';
    s.dataset.jsonld = '';
    s.textContent = text;
    document.head.appendChild(s);
  }
}
