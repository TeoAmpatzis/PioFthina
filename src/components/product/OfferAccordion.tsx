// The product page's «Τιμές» (V4 boards Product / ProductAny): the offers as an accordion of versions (./offerGroups:
// card maker, Box / Tray, colour or maker), each row with the board's art tile, name + tags, third column (length,
// socket, CL, cables), price count and lowest price, opening its offers: source (colour dot, decision 12) and shop,
// the shop's title shortened, product price (with the shop's own −N%), shipping, and the offer's link with its final
// price (the product price when shipping is unknown). The first version is open; with a saved build (graphics cards:
// every offer has its verdict and button) all are. Six versions, then «Δες και τις υπόλοιπες N».
// «Με μεταφορικά» changes only the versions' «Από» figure: the lowest known final price, or the lowest product price.
import { ArrowUpRight, ChevronDown, type LucideIcon } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { mouseColourName } from '../../lib/categoryRules';
import { formatPrice } from '../../lib/data';
import { merchantName, titleLang } from '../../lib/format';
import { tr, useLang, type Lang } from '../../lib/i18n';
import { availabilityOf, checkedAt, offerTotal } from '../../lib/offers';
import { encodeOfferChoice } from '../../lib/productSelection';
import { DIRECT_SHOPS, SOURCES } from '../../lib/sources';
import { shortTitles, titleOptions } from '../../lib/titles';
import { useMedia } from '../../lib/useMedia';
import type { BaseListing, Category, Latest } from '../../types';
import { isStale } from '../../ui/PriceCell';
import { SwitchRow } from '../../ui/SwitchRow';
import { seeOn } from '../../ui/sourceStrings';
import { UI } from '../../ui/strings';
import { Checked } from './OffersTable';
import { COL3, groupField, offerGroups, makerChips, type OfferGroup } from './offerGroups';
import { MORE } from './productMoreStrings';

/** Versions shown before «Δες και τις υπόλοιπες N» (the ProductAny board). */
const SHOWN = 6;
/** Offers shown per version before «Δείξε όλες (N)»: a popular card has hundreds, and the page was tens of thousands of pixels long on a phone. */
const ROWS = 20;
/** Phones: three offers per version, one version open at a time (the page was 30,000+ px long). */
const ROWS_PHONE = 3;
const SUB = { partner: MORE.subPartner, brand: MORE.subBrand, colour: MORE.subColour, packaging: MORE.subPackaging };
const COL3_HEAD = { gpu: MORE.colLength, cpu: MORE.colSocket, ram: MORE.colCas, psu: MORE.colCables } as const;
const MODULAR = { Full: MORE.modular, Semi: MORE.semi, Non: MORE.non } as Record<string, typeof MORE.modular>;

function col3Text(lang: Lang, cat: Category, v: (string | number)[]): string {
  if (cat === 'gpu') {
    if (!v.length) return '—';
    const r = (n: string | number) => Math.round(Number(n));
    return `${r(v[0])}${v.length > 1 && r(v[v.length - 1]) !== r(v[0]) ? `–${r(v[v.length - 1])}` : ''} mm`;
  }
  if (!v.length) return '—'; // R2: one quiet dash, the offers' note explains it once
  if (cat === 'ram') return `CL${v[0]}${v.length > 1 ? `–${v[v.length - 1]}` : ''}`;
  if (cat === 'psu') return v.map((x) => (MODULAR[String(x)] ? tr(lang, MODULAR[String(x)]) : String(x))).join(' · ');
  return v.join(' · ');
}

/** «κατάστημα X» / «N καταστήματα» / «μέσω X» (the board's second line under the source). */
function shopText(lang: Lang, l: BaseListing): string {
  const src = SOURCES[l.source].label;
  if (DIRECT_SHOPS.includes(l.source)) return src;
  if (l.merchant) return tr(lang, MORE.shopAt).replace('{s}', merchantName(l.merchant));
  if (l.shopCount != null && l.shopCount > 1) return tr(lang, MORE.shops).replace('{n}', String(l.shopCount));
  return tr(lang, MORE.via).replace('{s}', src);
}

export function OfferGroups({
  cat,
  icon: Icon,
  chip,
  offers,
  sources,
  fitLine,
  fitAction,
  openAll = false,
}: {
  cat: Category;
  /** The category's icon (cfg.icon), shown on each group's row. */
  icon: LucideIcon;
  chip: string;
  /** In the page's order (lib/offers.sortOffers). */
  offers: BaseListing[];
  sources: Latest['sources'];
  /** Graphics cards with a saved build: each offer's verdict line… */
  fitLine?: (l: BaseListing) => ReactNode;
  /** …and its add / replace button (`short`: the desktop row's one-word label). */
  fitAction?: (l: BaseListing, short: boolean) => ReactNode;
  /** With a saved build every version opens, so each card's verdict shows. */
  openAll?: boolean;
}) {
  const lang = useLang();
  const wide = useMedia('(min-width: 1024px)');
  const phone = useMedia('(max-width: 767px)');
  const allGroups = useMemo(() => offerGroups(cat, offers), [cat, offers]);
  const [maker, setMaker] = useState<string | null>(null);
  const by = groupField(cat, offers) as keyof typeof SUB;
  const chips = makerChips(by, allGroups);
  const active = maker && chips?.includes(maker) ? maker : null; // a maker the offers no longer have counts as «Όλοι»
  const groups = useMemo(() => (active ? allGroups.filter((g) => g.key === active) : allGroups), [allGroups, active]);
  const shorts = useMemo(() => {
    const s = shortTitles(offers.map((l) => l.title), chip, titleOptions(cat));
    return new Map(offers.map((l, i) => [l, s[i]]));
  }, [offers, chip, cat]);
  const [open, setOpen] = useState<Set<number>>(() => new Set(openAll ? groups.map((_, i) => i) : [0]));
  const [all, setAll] = useState(openAll);
  const [full, setFull] = useState<Set<number>>(new Set());
  const [ship, setShip] = useState(true);
  const price = (n: number) => formatPrice(n, lang);
  const head = cat in COL3_HEAD ? COL3_HEAD[cat as keyof typeof COL3_HEAD] : null;
  const shown = all ? groups : groups.slice(0, SHOWN);
  const one = allGroups.length === 1; // the section's chrome follows the product, not the chip

  const name = (g: OfferGroup) => (g.key == null ? tr(lang, by === 'colour' ? MORE.groupUnstated : MORE.groupOther) : by === 'colour' ? tr(lang, mouseColourName(g.key)) : g.key);
  const tags = (g: OfferGroup) =>
    [
      cat === 'gpu' && g.white && tr(lang, MORE.tagWhite),
      cat === 'gpu' && g.lowProfile && tr(lang, MORE.tagLow),
      cat === 'gpu' && g.itx && tr(lang, MORE.tagItx),
      by === 'colour' && tr(lang, MORE.tagColour),
    ]
      .filter(Boolean)
      .join(' · ');
  /** The version's «Από»: with shipping, its lowest known final price (else its product price "+ shipping"). */
  const best = (g: OfferGroup) => {
    const totals = g.offers.map((l) => [l, offerTotal(l)] as const).filter(([, t]) => t != null) as [BaseListing, number][];
    if (ship && totals.length) {
      const [l, t] = totals.reduce((a, b) => (b[1] < a[1] ? b : a));
      return { amount: t, plus: false, l };
    }
    return { amount: g.offers[0].price, plus: ship, l: g.offers[0] };
  };
  const toggle = (i: number) =>
    setOpen((s) => {
      const n = new Set(phone && !openAll ? [] : s);
      if (s.has(i)) n.delete(i);
      else n.add(i);
      return n;
    });

  return (
    <section aria-labelledby="offers-title" className="product-offers" data-groups={allGroups.length} data-shown={groups.length} data-offers={offers.length}>
      <div className="product-sec-head">
        <div>
          {/* tabIndex −1: a graphics card's "Pick a card from the shops" (header) moves the focus here. */}
          <h2 id="offers-title" tabIndex={-1} className="disp product-h2 outline-none">
            {tr(lang, MORE.offersTitle)}
          </h2>
          <p className="product-sub">{tr(lang, one ? MORE.subOne : SUB[by])}</p>
        </div>
        {!one && (
          <SwitchRow className="product-ship tap" on={ship} onChange={setShip} label={tr(lang, MORE.withShipping)} />
        )}
      </div>
      {chips && (
        <div className="product-makers" role="group" aria-label={tr(lang, MORE.makersLabel)}>
          {[null, ...chips].map((c) => (
            <button key={c ?? '*'} type="button" className="ui-chip tap" aria-pressed={active === c} onClick={() => { setMaker(c); setOpen(new Set(openAll && !c ? allGroups.map((_, j) => j) : [0])); setAll(openAll && !c); setFull(new Set()); }}>
              {c ?? tr(lang, MORE.makersAll)}
            </button>
          ))}
        </div>
      )}
      <div className="product-groups">
        {!one && (
          <div className="product-grow product-grow--head" aria-hidden="true">
            <span />
            <span>{tr(lang, MORE.colVersion)}</span>
            <span>{head && tr(lang, head)}</span>
            <span>{tr(lang, MORE.colPrices)}</span>
            <span className="text-right">{tr(lang, MORE.colFrom)}</span>
            <span />
          </div>
        )}
        {shown.map((g, i) => {
          const isOpen = one || open.has(i);
          const b = best(g);
          const panel = `offers-${i}`;
          const rows = full.has(i) ? g.offers : g.offers.slice(0, phone ? ROWS_PHONE : ROWS);
          return (
            <div key={g.key ?? '-'} className="product-group" data-group={g.key ?? ''} data-open={isOpen || undefined}>
              {!one && (
                <button type="button" className="product-grow" aria-expanded={isOpen} aria-controls={isOpen ? panel : undefined} onClick={() => toggle(i)}>
                  <span className="product-thumb" aria-hidden="true">
                    <Icon size={24} strokeWidth={2} />
                  </span>
                  <span className="product-gname">
                    <strong>{name(g)}</strong>
                    <span>{tags(g)}</span>
                  </span>
                  <span className="num product-gcol">{COL3[cat] ? col3Text(lang, cat, g.col3) : ''}</span>
                  <span className="num product-gcol">{`${g.offers.length} ${tr(lang, g.offers.length === 1 ? { el: 'τιμή', en: 'price' } : { el: 'τιμές', en: 'prices' })}`}</span>
                  <span className="product-gbest">
                    <span className="disp num">{price(b.amount)}</span>
                    <span>{b.plus ? tr(lang, MORE.plusShip) : tr(lang, MORE.atSource).replace('{s}', SOURCES[b.l.source].label)}</span>
                  </span>
                  <ChevronDown className="product-chev" aria-hidden="true" />
                </button>
              )}
              {isOpen && (
                <ul id={panel} className="product-olist">
                  {rows.map((l, j) => {
                    const t = offerTotal(l);
                    const a = availabilityOf(l);
                    const iso = checkedAt(sources, l.source);
                    return (
                      <li key={encodeOfferChoice(l)} data-offer data-first={(i === 0 && j === 0) || undefined} className="product-orow">
                        <span className="product-osrc">
                          <strong>
                            <span className="pdot" data-src={l.source} aria-hidden="true" />
                            {SOURCES[l.source].label}
                          </strong>
                          <span>
                            {shopText(lang, l)}
                            {a && ` · ${a}`}
                          </span>
                        </span>
                        <span className="product-otitle">
                          <span title={l.title} lang={titleLang(shorts.get(l) ?? '')}>{shorts.get(l)}</span>
                          {isStale(iso) && <Checked iso={iso} lang={lang} />}
                          {fitLine?.(l)}
                        </span>
                        <span data-cell="price" className="num product-oprice">
                          {price(l.price)}
                          {l.drop != null && l.drop >= 5 && <span className="badge badge-sale">−{l.drop}%</span>}
                        </span>
                        <span data-cell="shipping" data-unknown={t == null || undefined} className={`num product-oship ${t == null ? 'text-faint' : 'text-ok'}`}>
                          {t == null ? (
                            <>
                              <span aria-hidden="true" title={tr(lang, MORE.shipUnknown)}>
                                —
                              </span>
                              <span className="sr-only">{tr(lang, MORE.shipUnknown)}</span>
                            </>
                          ) : l.shipping === 0 ? tr(lang, MORE.shipFree) : tr(lang, MORE.shipPlus).replace('{p}', price(l.shipping!))}
                        </span>
                        <span className="product-ogo">
                          <a href={l.url} target="_blank" rel="nofollow noopener noreferrer" className={`ui-btn tap ${i === 0 && j === 0 ? 'ui-btn--primary ui-cta' : 'ui-btn--secondary'}`}>
                            <span data-cell="total" data-unknown={t == null || undefined} className="num">
                              {price(t ?? l.price)}
                            </span>
                            {/* Decision 10: a product price never passes for a final one (board Prod_psu «+ μεταφ.»). */}
                            {t == null && <span className="product-oplus">{tr(lang, MORE.plusShipShort)}</span>}
                            <ArrowUpRight className="size-4" aria-hidden="true" />
                            <span className="sr-only">{` ${seeOn(lang, l.source)} (${tr(lang, UI.newTab)})`}</span>
                          </a>
                          {fitAction?.(l, wide)}
                        </span>
                      </li>
                    );
                  })}
                  {rows.length < g.offers.length && (
                    <li className="product-more">
                      <button type="button" className="ui-btn ui-btn--secondary tap" data-more-offers onClick={() => setFull((s) => new Set(s).add(i))}>
                        {tr(lang, MORE.showAllOffers).replace('{n}', String(g.offers.length))}
                      </button>
                    </li>
                  )}
                </ul>
              )}
            </div>
          );
        })}
        {groups.length > SHOWN && (
          <div className="product-more">
            <button type="button" className="ui-btn ui-btn--secondary tap" data-more-groups onClick={() => setAll(!all)}>
              {all ? tr(lang, MORE.fewerGroups) : tr(lang, groups.length - SHOWN === 1 ? MORE.moreGroupsOne : MORE.moreGroups).replace('{n}', String(groups.length - SHOWN))}
            </button>
          </div>
        )}
      </div>
      {/* R2 (owner: the missing-data words only once): the page's one note, for the quiet «—» of the rows above. */}
      {(offers.some((l) => offerTotal(l) == null) || (!!COL3[cat] && groups.some((g) => !g.col3.length))) && <p className="product-note product-dash-note">{tr(lang, MORE.dashNote)}</p>}
    </section>
  );
}
