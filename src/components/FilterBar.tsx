import { useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import type { BaseListing } from '../types';
import { type Filters } from '../lib/data';
import { activeFilterCount, clearedFilters, extraValues } from '../lib/filtering';
import type { FacetCounts } from '../lib/facets';
import type { ExtraFilter, SidebarOption as Option } from '../lib/categoryRules';
import { groupName, segmentOptions, type CategoryConfig } from '../lib/categories';
import { T, tr, useLang, type Text } from '../lib/i18n';
import { formatPrice } from '../lib/format';
import { SOURCES, SOURCE_NAMES } from '../lib/sources';
import { RANGE_FIELDS, RANGE_UNITS } from '../lib/catalogueFilters';
import { RangeSlider } from './catalogue/RangeSlider';
import { priceBins } from './catalogue/priceBins';
import { CV, FILTER_HELP, GROUP_HELP, countText } from './catalogue/strings';
import { UI } from '../ui/strings';

const DEFAULT_BOUNDS: Record<string, { price: [number, number]; numeric?: [number, number]; step?: number }> = {
  gpu: { price: [0, 3000], numeric: [120, 380], step: 5 },
  cpu: { price: [0, 1500], numeric: [35, 350], step: 5 },
  mobo: { price: [0, 800] },
  ram: { price: [0, 1000], numeric: [1600, 8400], step: 100 },
  storage: { price: [0, 1500], numeric: [128, 8000], step: 128 },
  case: { price: [0, 500], numeric: [150, 500], step: 5 },
  psu: { price: [0, 600], numeric: [300, 1600], step: 50 },
  cooler: { price: [0, 400], numeric: [30, 190], step: 2 },
  'case-fan': { price: [0, 150] },
};
/** A folded list with more rows than this can be searched once opened (makers, colours). */
const SEARCH_OVER = 15;
const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');

interface Props<L extends BaseListing> {
  cfg: CategoryConfig<L>;
  filters: Filters;
  onChange: (f: Filters) => void;
  options: Record<string, Option[]>;
  counts?: FacetCounts;
  bare?: boolean;
  top?: ReactNode;
  onSkip?: () => void;
  /** Shops and groups with at least one product in the category; the others are not offered (B4). */
  present?: { sources: ReadonlySet<string>; groups: ReadonlySet<string> };
  bounds?: {
    price?: [number, number];
    numeric?: [number, number];
  };
  /** Every offer's product price: the price histogram (priceBins). */
  prices?: number[];
  /** What a histogram bar counts: the category list counts models (their cheapest price), pick mode counts offers. */
  priceUnit?: 'models' | 'offers';
}

/** One folding section (board: 800 title, gradient count of the ticked values, chevron). Folded content stays in the page, hidden. */
function Section({ title, help, picked, closed, children }: { title: string; help?: string; picked?: number; closed?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(!closed || (picked ?? 0) > 0);
  return (
    <section className="cv-sec">
      <h2>
        <button type="button" className="cv-sec__head" aria-expanded={open} onClick={() => setOpen(!open)}>
          <span>{title}</span>
          {picked ? <span className="cv-sec__n ui-grad" aria-hidden="true">{picked}</span> : null}
          <ChevronDown size={16} aria-hidden="true" className="cv-sec__chev" />
        </button>
      </h2>
      <div hidden={!open} className="cv-sec__body">
        {help && <p className="cv-sec__help">{help}</p>}
        {children}
      </div>
    </section>
  );
}

/** One maker head of the chip tree (NVIDIA / AMD / Intel). A button with its own state, like Section: a native <details>
 *  did not open on iPhone Safari inside the filter sheet. Open at first when it holds a ticked value; the content stays in the page, hidden. */
function TreeGroup({ title, picked, children }: { title: string; picked: number; children: ReactNode }) {
  const [open, setOpen] = useState(picked > 0);
  return (
    <div className="cv-tree">
      <button type="button" className="cv-tree__head" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span>{title}</span>
        {picked > 0 && <span className="cv-sec__n ui-grad">{picked}</span>}
        <ChevronDown size={16} aria-hidden="true" className="cv-tree__chev" />
      </button>
      <div hidden={!open}>{children}</div>
    </div>
  );
}

/** Folded rows behind «Δες άλλους N», each in its place (kept in the page, hidden). */
function More({ rows, label, less, search }: { rows: { id: string; name: string; folded?: boolean; node: ReactNode }[]; label: (n: number) => string; less: string; search: string }) {
  const [all, setAll] = useState(false);
  const [query, setQuery] = useState('');
  const folded = rows.filter((r) => r.folded).length;
  const searchable = all && rows.length > SEARCH_OVER;
  const q = searchable ? fold(query.trim()) : '';
  return (
    <>
      {searchable && (
        <div className="catalogue-filter-search">
          <input type="text" aria-label={search} placeholder={search} value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
      )}
      {rows.map((r) => (
        <div key={r.id} className={r.folded ? 'cv-fold' : undefined} hidden={q ? !fold(r.name).includes(q) : r.folded && !all}>
          {r.node}
        </div>
      ))}
      {folded > 0 && !q && (
        <button type="button" className="cv-more" aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? less : label(folded)}
        </button>
      )}
    </>
  );
}

/** The category's filter sidebar (V4 board): price histogram, folding multi-choice sections; the phone sheet edits a draft. */
export default function FilterBar<L extends BaseListing>({ cfg, filters: f, onChange, options, counts, bare, top, onSkip, bounds, prices, priceUnit = 'offers', present }: Props<L>) {
  const lang = useLang();
  const t = (x: Text) => tr(lang, x);
  const set = <K extends keyof Filters>(key: K, value: Filters[K]) => onChange({ ...f, [key]: value });
  const toggle = <V,>(values: V[], value: V) => (values.includes(value) ? values.filter((v) => v !== value) : [...values, value]);
  const range = RANGE_FIELDS[cfg.id as keyof typeof RANGE_FIELDS];
  // Where a filter above already asks for the same number (RAM speed), the slider stays only for an older link that set it.
  const showRange = range && (f.numericMin != null || f.numericMax != null || !cfg.extraFilters.some((x) => !x.hidden && x.key === range.field));
  const fallback = DEFAULT_BOUNDS[cfg.id];
  const active = activeFilterCount(f, cfg.groups);
  const check = (key: string, label: string, checked: boolean, change: () => void, count?: number, withCount = true) => (
    <label className="catalogue-filter-option cv-opt" key={key}>
      <input type="checkbox" className="ui-check" checked={checked} onChange={change} disabled={count === 0 && !checked} />
      <span>{label}</span>
      {withCount && <span className="catalogue-filter-count">{count == null ? '' : countText(count, lang)}</span>}
    </label>
  );
  const pickExtra = (x: ExtraFilter<L>, value: string) => {
    const now = extraValues(f.extra[x.key]);
    const next = now.includes(value) ? now.filter((v) => v !== value) : x.single ? [value] : [...now, value];
    set('extra', { ...f.extra, [x.key]: next.join(',') });
  };
  const extraRows = (x: ExtraFilter<L>) => {
    const values = extraValues(f.extra[x.key]);
    const opts: Option[] = (options[x.key] ?? []).filter((o: Option) => !o.none || values.includes(o.value));
    // An older link's value that is no option now ("?vram=16" = ≥ 16GB): ticked, so it can be taken off.
    const legacy = values.filter((v) => !opts.some((o) => o.value === v)).map((v) => ({ value: v, label: x.legacy?.(v) ?? v }));
    const row = (o: Option) => check(o.value, t(o.label), values.includes(o.value), () => pickExtra(x, o.value), counts?.extra[x.key]?.[o.value]);
    if (!opts.some((o) => o.group)) {
      // A ticked value is never folded away.
      const rows = [...legacy, ...opts].map((o: Option) => ({ id: o.value, name: t(o.label), folded: o.folded && !values.includes(o.value), node: row(o) }));
      return <More rows={rows} label={(n) => t(CV.more(n))} less={t(CV.less)} search={`${t(T.search)}: ${t(x.label)}`} />;
    }
    // The board's tree: maker heads, then series heads, then the chips.
    const heads = [...new Set(opts.map((o) => o.group!))];
    return (
      <>
        {legacy.map(row)}
        {heads.map((g) => {
          const mine = opts.filter((o) => o.group === g);
          const n = mine.filter((o) => values.includes(o.value)).length;
          return (
            <TreeGroup key={g} title={groupName(g, lang)} picked={n}>
              {[...new Set(mine.map((o) => o.sub ?? ''))].map((s) => (
                <div key={s} className="cv-tree__sub">
                  {s && <p className="cv-tree__subhead">{groupName(s, lang)}</p>}
                  {mine.filter((o) => (o.sub ?? '') === s).map(row)}
                </div>
              ))}
            </TreeGroup>
          );
        })}
      </>
    );
  };
  const priceMin = bounds?.price?.[0] ?? fallback?.price[0] ?? 0;
  const priceMax = bounds?.price?.[1] ?? fallback?.price[1] ?? 2000;
  const { edges, bars } = priceBins(prices ?? [], priceMin, priceMax);
  // Square-root heights: one 900-offer bar no longer flattens the rest, and the shape still shows (V4 R2).
  // The last bar («X € +») holds every dear offer, so it can dwarf the rest: its height stops at the tallest other bar,
  // its tooltip and its click keep the real count.
  const peak = Math.sqrt(Math.max(1, ...bars.slice(0, -1)));
  const anyPrice = f.minPrice == null && f.maxPrice == null;
  // The real ends of the prices shown (the slider's span stops at about the 97th percentile, `prices` is sorted): the first
  // bar means «up to X» and the last «X and above», so the label, the bar titles and the caption name these ends.
  const cheapest = prices?.length ? prices[0] : priceMin;
  const dearest = prices?.length ? prices[prices.length - 1] : priceMax;
  const money = (n: number) => formatPrice(n, lang).replace(/[.,]00(?=\D*$)/, '');

  return (
    <div className={`catalogue-filters cv-filters ${bare ? 'catalogue-sheet-filters' : ''}`}>
      {!bare && (
        <div className="catalogue-filters-heading cv-filters__head">
          <strong className="cv-filters__title">{t(T.filters)}</strong>
          {/* aria-disabled, not disabled: it would drop the keyboard focus on its own click. */}
          <button type="button" className="cv-clear" aria-disabled={active === 0} onClick={() => active > 0 && onChange(clearedFilters(f, cfg.groups, false))}>
            {t(CV.clear)}
            {active > 0 ? ` (${active})` : ''}
          </button>
        </div>
      )}
      {onSkip && (
        <button className="sr-only focus:not-sr-only ui-btn ui-btn--secondary" onClick={onSkip}>
          {t(T.skipToResults)}
        </button>
      )}
      {top}
      <div className="catalogue-filter-card cv-card">
        <div className="catalogue-filter-search">
          <input type="search" aria-label={t(T.search)} placeholder={t(cfg.searchPlaceholder)} value={f.query} onChange={(e) => set('query', e.target.value)} />
        </div>
        <section className="cv-sec cv-price">
          <div className="cv-price__head">
            <h2>{t(CV.price)}</h2>
            <span>{anyPrice ? t(CV.allPrices) : `${f.minPrice != null ? money(f.minPrice) : money(cheapest)} – ${f.maxPrice != null ? money(f.maxPrice) : money(dearest)}`}</span>
          </div>
          {prices && prices.length > 0 && (
            // A pointer shortcut over the slider (the slider and its two fields are the accessible control): not in the tab order.
            <div className="cv-hist" aria-hidden="true">
              {bars.map((n, i) => {
                const lo = edges[i];
                const hi = edges[i + 1];
                // The first bar also holds everything below, the last everything above: they set no lower / upper limit.
                const first = i === 0;
                const last = i === bars.length - 1;
                const bottom = first ? null : lo;
                const top = last ? null : hi;
                const on = !anyPrice && (f.minPrice == null || hi > f.minPrice + 0.5) && (f.maxPrice == null || lo < f.maxPrice - 0.5);
                return (
                  <button
                    type="button"
                    key={i}
                    tabIndex={-1}
                    className="cv-hist__bar"
                    data-state={n === 0 ? 'none' : on ? 'on' : anyPrice ? 'all' : 'off'}
                    style={{ height: n === 0 ? '3px' : `${Math.min(100, Math.max(8, Math.round((100 * Math.sqrt(n)) / peak)))}%` }}
                    title={`${first ? `${money(cheapest)} – ${money(hi)}` : last ? `${money(lo)} – ${money(dearest)}` : t(CV.priceBar(money(lo), money(hi)))} · ${t(priceUnit === 'models' ? CV.models(n) : CV.offers(n))}`}
                    onClick={() => onChange(f.minPrice === bottom && f.maxPrice === top ? { ...f, minPrice: null, maxPrice: null } : { ...f, minPrice: bottom, maxPrice: top })}
                  />
                );
              })}
            </div>
          )}
          {prices && prices.length > 0 && (
            <div className="cv-hist__ends" aria-hidden="true">
              <span>{money(cheapest)}</span>
              <span>{money(dearest)}</span>
            </div>
          )}
          <RangeSlider
            minBound={priceMin}
            maxBound={priceMax}
            step={priceMax - priceMin > 500 ? 5 : 1}
            unit="€"
            minValue={f.minPrice}
            maxValue={f.maxPrice}
            onChange={(min, max) => onChange({ ...f, minPrice: min, maxPrice: max })}
            minAriaLabel={`${t(UI.cataloguePrice)} ${t(UI.catalogueFrom)}`}
            maxAriaLabel={t(T.maxPriceLabel)}
            fromPlaceholder={t(UI.catalogueFrom)}
            toPlaceholder={t(UI.catalogueTo)}
          />
        </section>
        {/* Motherboards: the main sockets are the pills above the list (platform, then its sockets); the sidebar has the full socket tree. */}
        {cfg.id !== 'mobo' && (
          <Section title={t(cfg.groupLabel)} help={GROUP_HELP[cfg.id] && t(GROUP_HELP[cfg.id])} picked={f.groups.length}>
            {cfg.groups.filter((g) => !present || present.groups.has(g) || f.groups.includes(g)).map((g) => check(g, groupName(g, lang), f.groups.includes(g), () => set('groups', toggle(f.groups, g)), counts?.groups[g]))}
          </Section>
        )}
        {cfg.extraFilters
          .filter((x) => !x.hidden && ((options[x.key]?.some((o: Option) => !o.none) ?? true) || extraValues(f.extra[x.key]).length > 0))
          .map((x, i) => (
            <Section key={x.key} title={t(x.label)} help={FILTER_HELP[cfg.id]?.[x.key] && t(FILTER_HELP[cfg.id][x.key])} picked={extraValues(f.extra[x.key]).length} closed={x.closed ?? i >= 4}>
              {extraRows(x)}
            </Section>
          ))}
        {cfg.segments && (
          // Nothing ticked = all (the default, V4 R2); one choice at a time, a second click on it goes back to all.
          <Section title={t(T.segment)} closed picked={f.segment === 'all' ? 0 : 1}>
            {segmentOptions(cfg)
              .filter((s) => s.value !== 'all')
              .map((s) => check(s.value, t(s.label), f.segment === s.value, () => set('segment', f.segment === s.value ? 'all' : s.value), counts?.segment[s.value]))}
          </Section>
        )}
        {showRange && (
          <Section title={t(range.label)} closed picked={f.numericMin != null || f.numericMax != null ? 1 : 0}>
            <RangeSlider
              minBound={bounds?.numeric?.[0] ?? fallback?.numeric?.[0] ?? 0}
              maxBound={bounds?.numeric?.[1] ?? fallback?.numeric?.[1] ?? 1000}
              step={fallback?.step ?? 5}
              unit={RANGE_UNITS[cfg.id] ?? ''}
              minValue={f.numericMin}
              maxValue={f.numericMax}
              onChange={(min, max) => onChange({ ...f, numericMin: min, numericMax: max })}
              minAriaLabel={`${t(range.label)} ${t(UI.catalogueFrom)}`}
              maxAriaLabel={`${t(range.label)} ${t(UI.catalogueTo)}`}
              fromPlaceholder={t(UI.catalogueFrom)}
              toPlaceholder={t(UI.catalogueTo)}
            />
            {/* Unticked by default (V4 R2): ticked = only the parts that state the value (`unknown=0`). */}
            {check('unknown', t(CV.statedOnly), f.includeUnknown === false, () => set('includeUnknown', f.includeUnknown === false), undefined, false)}
          </Section>
        )}
        <Section title={t(CV.shop)} closed picked={f.sources.length}>
          {SOURCE_NAMES.filter((s) => !present || present.sources.has(s) || f.sources.includes(s)).map((source) =>
            check(source, SOURCES[source].label, f.sources.includes(source), () => set('sources', toggle(f.sources, source)), counts?.sources[source]),
          )}
        </Section>
        <Section title={t(CV.dealsShip)} closed picked={[f.declared, f.ship, f.lowOnly, f.two].filter(Boolean).length}>
          {check('declared', t(CV.declared), !!f.declared, () => set('declared', !f.declared), counts?.declared)}
          {check('ship', t(CV.ship), !!f.ship, () => set('ship', !f.ship), counts?.ship)}
          {check('low', t(CV.low), f.lowOnly, () => set('lowOnly', !f.lowOnly), counts?.low)}
          {check('two', t(CV.two), !!f.two, () => set('two', !f.two), counts?.two)}
        </Section>
        <label className="cv-last">
          <span>{t(CV.confirmedOnly)}</span>
          {counts?.sale != null && <span className="catalogue-filter-count">{countText(counts.sale, lang)}</span>}
          <input type="checkbox" className="cv-switch" checked={f.saleOnly} onChange={() => set('saleOnly', !f.saleOnly)} />
        </label>
      </div>
    </div>
  );
}

