import { ArrowRight, Columns2, Compass, Laptop, Monitor, PcCase, Search, Star, TrendingUp, Wrench, type LucideIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { COMPARE_ENABLED } from '../lib/compare/flag';
import { formatPrice } from '../lib/format';
import { dealIsFresh, loadHome, type HomeFile } from '../lib/homeData';
import { tr, useLang, type Text } from '../lib/i18n';
import { storedImage } from '../lib/images';
import { loadManifest } from '../lib/manifest';
import { CATEGORY_LIST } from '../lib/routes';
import { matchCategories } from '../lib/search';
import type { Category } from '../types';
import { CategoryArt } from '../ui/art';
import type { NavId } from './navLinks';
import { has, NAV } from './navLinks';
import { CATS, FAMILIES, familyCats, href } from './nav';
import { PAGE, SHELL } from './texts';

export type Current = Category | NavId | null;

/** The menu's own texts: here, not in texts.ts, so they load with the menu (it is a chunk of its own, opened on demand). */
const MENU = {
  groups: { el: 'Ομάδες', en: 'Groups' },
  allParts: { el: 'Όλα τα κομμάτια PC', en: 'All PC parts' },
  allPeripherals: { el: 'Όλα τα περιφερειακά', en: 'All peripherals' },
  /** «1.337 τιμές» (listings in the manifest). */
  prices: { el: '{n} τιμές', en: '{n} prices' },
  models: { el: '{n} μοντέλα', en: '{n} models' },
  isNew: { el: 'Νέα', en: 'New' },
  upTo: { el: 'έως −{n}%', en: 'up to −{n}%' },
  featDeal: { el: 'Πέφτει τώρα', en: 'Dropping now' },
  featDemo: { el: 'Τιμή σήμερα', en: 'Price today' },
  featUsual: { el: 'συνηθισμένη {p}', en: 'usual {p}' },
  featLowest: { el: 'η χαμηλότερη από τις πηγές μας', en: 'the lowest across our sources' },
  allDeals: { el: 'Όλες οι προσφορές', en: 'All deals' },
  toolBuilder: { el: 'Φτιάξε PC κομμάτι-κομμάτι', en: 'Build a PC part by part' },
  toolGuide: { el: 'Λίγες ερωτήσεις, έως 3 προτάσεις', en: 'A few questions, up to 3 suggestions' },
  toolCompare: { el: 'Έως 4 προϊόντα δίπλα-δίπλα', en: 'Up to 4 products side by side' },
  toolDeals: { el: 'Τιμές κάτω από τη συνηθισμένη', en: 'Prices below the usual' },
  promoToday: { el: 'Σήμερα', en: 'Today' },
  promoGuideKicker: { el: 'Δεν ξέρεις τι χρειάζεσαι;', en: 'Not sure what you need?' },
  promoGuideText: { el: 'Σου δείχνουμε έως 3 προτάσεις PC', en: 'We show you up to 3 PC suggestions' },
  promoBuilderKicker: { el: 'Ξέρεις τι θέλεις;', en: 'Know what you want?' },
  promoBuilderText: { el: 'Ελέγχουμε αν ταιριάζουν', en: 'We check that they fit' },
};

/**
 * The mega menu's quick links (V4, Cats board «AM5 · LGA1851 · …»): up to three of a category's own pill groups, as
 * the category page writes them in its address (src/lib/filterUrl.ts: `<groupParam>=<slug of the English name>`).
 * `g` is the group's key and `label` its name (categories.tsx groupName); tests/unit/shellNav.test.ts checks both
 * against the category configs, so a renamed group or parameter fails the test instead of opening a dead filter.
 */
export const QUICK: Partial<Record<Category, { g: string; label: Text; q: string }[]>> = {
  cpu: [{ g: 'AMD', label: 'AMD', q: 'brand=amd' }, { g: 'Intel', label: 'Intel', q: 'brand=intel' }],
  mobo: [{ g: 'AM5', label: 'AM5', q: 'sock=am5' }, { g: 'LGA1851', label: 'LGA1851', q: 'sock=lga1851' }, { g: 'AM4', label: 'AM4', q: 'sock=am4' }],
  ram: [{ g: 'DDR5', label: 'DDR5', q: 'type=ddr5' }, { g: 'DDR4', label: 'DDR4', q: 'type=ddr4' }],
  gpu: [{ g: 'NVIDIA', label: 'NVIDIA', q: 'brand=nvidia' }, { g: 'AMD', label: 'AMD', q: 'brand=amd' }, { g: 'Intel', label: 'Intel', q: 'brand=intel' }],
  storage: [{ g: 'NVMe', label: 'NVMe', q: 'type=nvme' }, { g: 'SATA SSD', label: 'SATA SSD', q: 'type=sata-ssd' }, { g: 'HDD', label: 'HDD', q: 'type=hdd' }],
  case: [{ g: 'Midi Tower', label: 'Midi Tower', q: 'size=midi-tower' }, { g: 'Mini Tower', label: 'Mini Tower', q: 'size=mini-tower' }, { g: 'SFF / Cube', label: 'SFF / Cube', q: 'size=sff-cube' }],
  psu: [{ g: 'Gold', label: 'Gold', q: 'eff=gold' }, { g: 'Platinum', label: 'Platinum', q: 'eff=platinum' }, { g: 'Bronze', label: 'Bronze', q: 'eff=bronze' }],
  cooler: [{ g: 'Αέρα', label: { el: 'Αέρα', en: 'Air' }, q: 'type=air' }, { g: 'AIO 240–280', label: 'AIO 240–280', q: 'type=aio-240-280' }, { g: 'AIO 360–420', label: 'AIO 360–420', q: 'type=aio-360-420' }],
  fan: [{ g: '120mm', label: '120mm', q: 'size=120mm' }, { g: '140mm', label: '140mm', q: 'size=140mm' }],
  monitor: [{ g: '≤24"', label: '≤24"', q: 'size=24' }, { g: '25–27"', label: '25–27"', q: 'size=25-27' }, { g: '28–32"', label: '28–32"', q: 'size=28-32' }],
  mouse: [{ g: 'wireless', label: { el: 'Ασύρματα', en: 'Wireless' }, q: 'connection=wireless' }, { g: 'wired', label: { el: 'Ενσύρματα', en: 'Wired' }, q: 'connection=wired' }],
  headphones: [{ g: 'over-ear', label: 'Over-ear', q: 'type=over-ear' }, { g: 'in-ear', label: { el: 'In-ear / ψείρες', en: 'In-ear / earbuds' }, q: 'type=in-ear-earbuds' }],
  laptops: [{ g: '14–14.9"', label: '14–14.9"', q: 'screen=14-14.9' }, { g: '15–15.9"', label: '15–15.9"', q: 'screen=15-15.9' }],
  mousepad: [{ g: 'xl', label: 'XL', q: 'size=xl' }, { g: 'large', label: 'Large', q: 'size=large' }, { g: 'medium', label: 'Medium', q: 'size=medium' }],
};

type Counts = Partial<Record<Category, number>>;
/** A category's badges from home.json: «Νέα» (public under 30 days) and its best fresh deal (the home mosaic's rule). */
type Badges = Partial<Record<Category, { isNew: boolean; drop: number }>>;

const n = (lang: 'el' | 'en', v: number) => v.toLocaleString(lang === 'el' ? 'el-GR' : 'en-IE');

/** One category: its drawing (art.tsx), name, «N μοντέλα · N τιμές» (manifest), badges, up to three quick links (QUICK). */
function Item({ cat, current, prices, models, badge, quick, onPick }: { cat: Category; current: Current; prices?: Counts; models?: Counts; badge?: Badges[Category]; quick: boolean; onPick?: () => void }) {
  const lang = useLang();
  const c = CATS[cat];
  const links = quick ? QUICK[cat] ?? [] : [];
  const meta = [models?.[cat] != null && tr(lang, MENU.models).replace('{n}', n(lang, models[cat]!)), prices?.[cat] != null && tr(lang, MENU.prices).replace('{n}', n(lang, prices[cat]!))].filter(Boolean).join(' · ');
  return (
    <li className="shell-mega__row">
      <a href={href.category(cat)} onClick={onPick} data-cat-link aria-current={current === cat ? 'page' : undefined} className="shell-mega__item">
        <span className={`shell-mega__tile shell-mega__tile--art${cat === 'gpu' ? ' ui-grad' : ''}`}><CategoryArt cat={cat} size={44} white={cat === 'gpu'} /></span>
        <span className="flex min-w-0 flex-col leading-tight">
          <strong className="shell-mega__name">{tr(lang, c.name)}</strong>
          {/* Always one line tall, so the row keeps its size when the counts arrive. */}
          <span className="num shell-mega__meta">{meta || ' '}</span>
        </span>
        {badge && (badge.drop > 0 || badge.isNew) && (
          <span className="shell-mega__badges">
            {badge.drop > 0 && <span className="num shell-mega__drop">{tr(lang, MENU.upTo).replace('{n}', String(Math.round(badge.drop)))}</span>}
            {/* One badge: the drop wins (two would cover the name). */}
            {badge.isNew && !(badge.drop > 0) && <span className="shell-mega__new">{tr(lang, MENU.isNew)}</span>}
          </span>
        )}
      </a>
      {links.length > 0 && (
        <span className="shell-mega__quick">
          {links.map((l) => (
            <a key={l.q} href={`${href.category(cat)}?${l.q}`} onClick={onPick}>{tr(lang, l.label)}</a>
          ))}
        </span>
      )}
    </li>
  );
}

/** One tool of the «Εργαλεία» group: same row, its one-line description instead of the count. */
function Tool({ icon: Icon, title, text, to, on, onPick }: { icon: LucideIcon; title: Text; text: Text; to: string; on: boolean; onPick?: () => void }) {
  const lang = useLang();
  return (
    <li className="shell-mega__row">
      <a href={to} onClick={onPick} data-cat-link aria-current={on ? 'page' : undefined} className="shell-mega__item">
        <span className="shell-mega__tile ui-grad"><Icon className="h-[22px] w-[22px]" aria-hidden="true" /></span>
        <span className="flex min-w-0 flex-col leading-tight">
          <strong className="shell-mega__name">{tr(lang, title)}</strong>
          <span className="shell-mega__meta">{tr(lang, text)}</span>
        </span>
      </a>
    </li>
  );
}

/** The image of the featured card: the product photo, else (none or failed) the category drawing. */
function FeatImg({ img, cat }: { img: string | null; cat: Category }) {
  const [failed, setFailed] = useState(false);
  const src = storedImage(img)?.src;
  return src && !failed ? <img src={`${src}-320.webp`} alt="" width={72} height={72} decoding="async" onError={() => setFailed(true)} /> : <CategoryArt cat={cat} size={72} />;
}

/**
 * The promo column's first card, from home.json: the biggest fresh deal (dealIsFresh, as on the home page), else the
 * home's demo product with today's price, else the plain deals card. Keeps its room while home.json loads.
 */
function Featured({ home, onPick }: { home: HomeFile | null | undefined; onPick?: () => void }) {
  const lang = useLang();
  if (home === undefined) return <div className="shell-feat shell-feat--room" aria-hidden="true" />;
  const deal = home?.deals.find((d) => dealIsFresh(d));
  const demo = home?.demo;
  if (!deal && !demo) {
    return has('deals') ? (
      <a href="/deals" onClick={onPick} className="shell-promo">
        <span className="shell-promo__kick text-success-fg">{tr(lang, MENU.promoToday)}</span>
        <strong>{tr(lang, PAGE.deals.title)}</strong>
        <span className="shell-promo__text">{tr(lang, MENU.toolDeals)} →</span>
      </a>
    ) : null;
  }
  const to = deal ? deal.href : demo!.href;
  const cat = (deal ? deal.cat : to.split('/')[1]) as Category;
  return (
    <div className="shell-feat">
      <a href={to} onClick={onPick} className="shell-feat__card">
        <span className="shell-promo__kick text-success-fg">{tr(lang, deal ? MENU.featDeal : MENU.featDemo)}</span>
        <span className="shell-feat__top">
          <span className="shell-feat__img"><FeatImg img={deal ? deal.img : null} cat={cat} /></span>
          {deal && <span className="disp num ui-grad shell-feat__drop">−{deal.percent}%</span>}
        </span>
        <span className="shell-feat__cat">{tr(lang, CATS[cat].name)}</span>
        <strong className="shell-feat__name">{deal ? deal.name : demo!.name}</strong>
        <span className="shell-feat__price">
          <span className="disp num">{formatPrice(deal ? deal.price : demo!.price, lang)}</span>
          <small className="num">{deal ? tr(lang, MENU.featUsual).replace('{p}', formatPrice(deal.median, lang)) : tr(lang, MENU.featLowest)}</small>
        </span>
      </a>
      {has('deals') && <a href="/deals" onClick={onPick} className="shell-feat__all">{tr(lang, MENU.allDeals)}<ArrowRight className="h-4 w-4" aria-hidden="true" /></a>}
    </div>
  );
}

type GroupId = 'parts' | 'peripherals' | 'laptops' | 'tools';
const GROUP_ICON: Record<GroupId, LucideIcon> = { parts: PcCase, peripherals: Monitor, laptops: Laptop, tools: Star };

/**
 * The «Κατηγορίες» panel (Cats view=mega): groups (Εξαρτήματα PC, Περιφερειακά, Εργαλεία) with the «Βρες κατηγορία»
 * filter on the left, the picked group's categories in the middle (icon tile, «N τιμές», quick links), three promo
 * cards on the right (≥ 1280 px). A group opens on click, or on hover after 150 ms (a pointer passing by doesn't
 * switch it; touch never hovers). The filter matches every category the way the search does (matchCategories).
 * ↑/↓ move between the filter and the category links; Esc and outside clicks are the header's.
 */
export function MegaMenu({ id, current, prices, onPick, focus = false }: { id?: string; current: Current; prices?: Counts; onPick?: () => void; focus?: boolean }) {
  const lang = useLang();
  const [q, setQ] = useState('');
  const start: GroupId =
    current === 'builder' || current === 'guide' || current === 'deals' ? 'tools' : (FAMILIES.find((f) => familyCats(f).includes(current as Category))?.id ?? FAMILIES[0].id);
  const [group, setGroup] = useState<GroupId>(start);
  // home.json and the manifest are fetched once per visit (loadHome / loadManifest keep them); undefined = loading.
  const [home, setHome] = useState<HomeFile | null | undefined>(undefined);
  const [models, setModels] = useState<Counts>();
  useEffect(() => {
    let live = true;
    loadHome().then((h) => live && setHome(h), () => live && setHome(null));
    loadManifest().then((m) => live && setModels(Object.fromEntries(CATEGORY_LIST.map((c) => [c, m.cats[c]?.models]))), () => undefined);
    return () => {
      live = false;
    };
  }, []);
  const badges: Badges = {};
  for (const c of home?.categories ?? []) badges[c.id] = { isNew: c.isNew, drop: Math.max(0, ...home!.deals.filter((d) => d.cat === c.id && dealIsFresh(d)).map((d) => d.percent)) };
  const hover = useRef<number | undefined>(undefined);
  const qRef = useRef(q);
  useEffect(() => {
    qRef.current = q;
  }, [q]);
  useEffect(() => () => clearTimeout(hover.current), []);
  const found = q.trim() ? matchCategories(q, CATEGORY_LIST.map((cat) => ({ cat, words: [tr(lang, CATS[cat].name), ...CATS[cat].words] }))) : null;
  const guide = NAV.find((x) => x.id === 'guide')!;
  const tools = [
    { id: 'builder', icon: Wrench, title: PAGE.builder.title, text: MENU.toolBuilder, to: href.builder },
    { id: 'guide', icon: Compass, title: SHELL.sheetGuide, text: MENU.toolGuide, to: guide.href },
    ...(COMPARE_ENABLED ? [{ id: 'compare', icon: Columns2, title: PAGE.compare.title, text: MENU.toolCompare, to: '/compare' }] : []),
    ...(has('deals') ? [{ id: 'deals', icon: TrendingUp, title: PAGE.deals.title, text: MENU.toolDeals, to: '/deals' }] : []),
  ];
  const groups = [
    ...FAMILIES.map((f) => ({ id: f.id as GroupId, title: f.title, count: familyCats(f).length })),
    { id: 'tools' as const, title: SHELL.footerTools, count: tools.length },
  ];
  const fam = FAMILIES.find((f) => f.id === group);
  const pick = (g: GroupId) => {
    setGroup(g);
    setQ('');
  };
  const arrows = (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const stops = [...e.currentTarget.querySelectorAll<HTMLElement>('input, a[data-cat-link]')];
    const at = document.activeElement as HTMLElement;
    // From a quick link: ↓ goes to the next category, ↑ back to its own.
    const own = stops.includes(at) ? null : at.closest('li')?.querySelector<HTMLElement>('a[data-cat-link]');
    const i = stops.indexOf(own ?? at);
    const next = i < 0 ? undefined : stops[i + (e.key === 'ArrowDown' ? 1 : own ? 0 : -1)];
    if (!next) return;
    e.preventDefault();
    next.focus();
  };
  const list = (cats: Category[], quick: boolean) => (
    <ul className="shell-mega__grid">
      {cats.map((cat) => <Item key={cat} cat={cat} current={current} prices={prices} models={models} badge={badges[cat]} quick={quick} onPick={onPick} />)}
    </ul>
  );
  return (
    <nav id={id} aria-label={tr(lang, SHELL.categories)} className="shell-mega" onKeyDown={arrows}>
      <div role="group" aria-label={tr(lang, MENU.groups)} className="shell-mega__groups">
        <div className="shell-mega__find">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            // The menu opens on its filter (↓ from there reaches the first link).
            autoFocus={focus}
            onKeyDown={(e) => {
              // Esc with text clears the filter first; the header's Esc (close) only sees the next one.
              if (e.key === 'Escape' && q) {
                setQ('');
                e.stopPropagation();
              }
            }}
            aria-label={tr(lang, SHELL.findCategory)}
            placeholder={tr(lang, SHELL.findCategory)}
            className="[&::-webkit-search-cancel-button]:hidden"
          />
        </div>
        {groups.map((g) => {
          const Icon = GROUP_ICON[g.id];
          const on = !found && g.id === group;
          return (
            <button
              key={g.id}
              type="button"
              aria-pressed={on}
              onClick={() => pick(g.id)}
              onPointerEnter={(e) => {
                if (e.pointerType !== 'mouse') return;
                clearTimeout(hover.current);
                hover.current = window.setTimeout(() => !qRef.current.trim() && setGroup(g.id), 150);
              }}
              onPointerLeave={() => clearTimeout(hover.current)}
              className="shell-mega__group"
            >
              <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span className="flex-1">{tr(lang, g.title)}</span>
              <span className="num text-[12px] opacity-70" aria-hidden="true">{g.count}</span>
            </button>
          );
        })}
        <span className="flex-1" aria-hidden="true" />
        <a href={href.parts} onClick={onPick} className="shell-mega__all">
          {tr(lang, SHELL.allCategories)}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </a>
      </div>

      <div key={found ? 'q' : group} role="region" aria-label={tr(lang, fam ? fam.title : SHELL.footerTools)} className="shell-mega__main ui-swap">
        {found ? (
          found.length ? list(found, false) : <p className="px-2 py-2 text-sm text-muted" role="status">{tr(lang, SHELL.noCategory)}</p>
        ) : (
          <>
            <div className="shell-mega__head">
              <strong>{tr(lang, fam ? fam.title : SHELL.footerTools)}</strong>
              {fam && (
                <a href={href.parts} onClick={onPick} className="shell-mega__more">
                  {tr(lang, fam.id === 'parts' ? MENU.allParts : MENU.allPeripherals)}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </a>
              )}
            </div>
            {fam ? (
              list(familyCats(fam), true)
            ) : (
              <ul className="shell-mega__grid">
                {tools.map((t) => <Tool key={t.id} icon={t.icon} title={t.title} text={t.text} to={t.to} on={current === t.id} onPick={onPick} />)}
              </ul>
            )}
          </>
        )}
      </div>

      <aside className="shell-mega__promo">
        <Featured home={home} onPick={onPick} />
        <a href={guide.href} onClick={onPick} className="shell-promo">
          <span className="shell-promo__kick text-accent">{tr(lang, MENU.promoGuideKicker)}</span>
          <strong>{tr(lang, SHELL.sheetGuide)}</strong>
          <span className="shell-promo__text">{tr(lang, MENU.promoGuideText)} →</span>
        </a>
        <a href={href.builder} onClick={onPick} className="shell-promo">
          <span className="shell-promo__kick text-warning-fg">{tr(lang, MENU.promoBuilderKicker)}</span>
          <strong>{tr(lang, SHELL.sheetBuilder)}</strong>
          <span className="shell-promo__text">{tr(lang, MENU.promoBuilderText)} →</span>
        </a>
      </aside>
    </nav>
  );
}
