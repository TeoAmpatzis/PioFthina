import { ChevronDown, House, LayoutGrid, Wrench } from 'lucide-react';
import { lazy, Suspense, useState, type ReactNode } from 'react';
import { tr, useLang, type Text } from '../lib/i18n';
import type { Category } from '../types';
import { LinkButton } from '../ui/Button';
import { Breadcrumbs, StatusLine, type SourceTimes, type StaleIn } from '../ui/nav';
import { SearchBox, type SearchSetup } from '../ui/SearchBox';
import { UI, plural } from '../ui/strings';
import { Wordmark } from '../ui/logos';
import { CategoryArt, type ArtCategory } from '../ui/art';
import type { Current } from './MegaMenu';
import { OWNER_NAME } from '../lib/site';
import { REGISTRY } from '../lib/registry';
import { COMPARE_ENABLED } from '../lib/compare/flag';
import { CMP } from '../lib/compare/strings';
import { CATS, FAMILIES, GROUPS, familyCats, href, type Family } from './nav';
import { NAV, has } from './navLinks';
import { PAGE, SHELL } from './texts';

/** Category tiles: icon, name, model count; the current one is marked. Used by /parts, the home and 404. */
export function Tiles({ current, counts, cats }: { current?: Current; counts?: Partial<Record<Category, number>>; cats: Category[] }) {
  const lang = useLang();
  return (
    // Five tiles (Core parts) in four columns leave one alone on its row: three, then five on wide screens.
    <ul className={`grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 ${cats.length === 5 ? 'lg:grid-cols-3 xl:grid-cols-5' : 'lg:grid-cols-4'}`}>
      {cats.map((cat) => {
        const c = CATS[cat];
        const here = current === cat;
        return (
          <li key={cat}>
            <a
              href={href.category(cat)}
              aria-current={here ? 'page' : undefined}
              className={`parts-tile flex h-full min-h-20 items-center gap-3 rounded-xl border p-4 ${
                here ? 'border-accent bg-brand-subtle text-accent' : 'border-edge bg-panel text-fg shadow-[var(--slab-shadow)] hover:border-edge-hover hover:bg-hover'
              }`}
            >
              <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-[rgb(255_243_234)] ring-1 ring-inset ring-[rgb(var(--p)/.25)]"><CategoryArt cat={cat as ArtCategory} size={40} /></span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold leading-5">{tr(lang, c.name)}</span>
                {/* Always one line tall, so the tile keeps its size when the counts arrive (no layout shift). */}
                <span className="ui-num block text-xs text-muted" aria-hidden={counts?.[cat] == null || undefined}>
                  {counts?.[cat] != null ? plural(lang, counts[cat]!, UI.modelForms) : '\u00a0'}
                </span>
              </span>
            </a>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * /parts, «Όλες οι κατηγορίες»: every family with its groups of tiles (the header holds the search and the language switch at every width).
 * Below 640 px the families come first and a tap opens that family's tiles below it, on the same address.
 */
export function PartsPage({ current, counts }: { current?: Current; counts?: Partial<Record<Category, number>> }) {
  const lang = useLang();
  const title = tr(lang, SHELL.allCategories);
  // On phones every family starts open (13 categories one tap away); a tap folds one.
  const [closed, setClosed] = useState<Family['id'][]>([]);
  return (
    <div className="flex flex-col gap-5">
      <Breadcrumbs items={[{ label: tr(lang, UI.home), href: '/' }, { label: tr(lang, SHELL.allCategories) }]} />
      <h1 className="disp text-3xl tracking-tight">{title.slice(0, title.lastIndexOf(' ') + 1)}<span className="ui-grad-text">{title.slice(title.lastIndexOf(' ') + 1)}</span></h1>
      {FAMILIES.map((f) => {
        const n = familyCats(f).length;
        return (
          <div key={f.id} className="flex flex-col gap-3">
            <h2 className="sm:hidden">
              <button
                type="button"
                aria-expanded={!closed.includes(f.id)}
                aria-controls={`family-${f.id}`}
                onClick={() => setClosed(closed.includes(f.id) ? closed.filter((x) => x !== f.id) : [...closed, f.id])}
                className="parts-tile flex min-h-14 w-full items-center gap-3 rounded-xl border border-edge bg-panel px-4 text-left shadow-[var(--slab-shadow)] hover:bg-hover"
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-base font-semibold">{tr(lang, f.title)}</span>
                  <span className="ui-num block text-xs text-muted">{n} {tr(lang, n === 1 ? UI.categoryOne : UI.categoryMany)}</span>
                </span>
                <ChevronDown className={`h-5 w-5 shrink-0 text-muted ${!closed.includes(f.id) ? 'rotate-180' : ''}`} aria-hidden="true" />
              </button>
            </h2>
            <section id={`family-${f.id}`} className={`${!closed.includes(f.id) ? 'flex' : 'hidden sm:flex'} flex-col gap-3`}>
              <h2 className="disp hidden text-xl tracking-tight sm:block">{tr(lang, f.title)}</h2>
              {f.groups.map((g) => (
                <div key={tr('en', g.title)} className="flex flex-col gap-2">
                  {f.groups.length > 1 && <h3 className="parts-kicker">{tr(lang, g.title)}</h3>}
                  <Tiles current={current} counts={counts} cats={g.cats} />
                </div>
              ))}
            </section>
          </div>
        );
      })}
      <LinkButton variant="primary" icon={Wrench} href={href.builder} className="ui-cta w-full sm:w-auto sm:self-start">
        PC Builder
      </LinkButton>
    </div>
  );
}

// The 404 tag drawing (Pages board): its own small chunk, in a box of fixed size (CLS 0); offline it is simply left out.
const NotFoundArt = lazy(() =>
  import('../ui/art').then(
    (m) => ({ default: () => <m.ErrorArt kind="notfound" /> as ReactNode }),
    () => ({ default: () => null as ReactNode }),
  ),
);

/**
 * 404 (UX-08; V4 Pages board «notfound»): kicker «Σφάλμα 404», the title with its last words in the gradient, the
 * sentence, search, «Πήγαινε στην αρχική» / «Όλες οι κατηγορίες» / PC Builder, the category chips; the tag drawing
 * beside it on desktop. Kept to one screen with the footer at 1440×1100 (design-layout.spec). The board's «Μήπως
 * έψαχνες» product row is left out: the 404 has no product data.
 */
export function NotFoundPage({ search }: { counts?: Partial<Record<Category, number>>; search: SearchSetup }) {
  const lang = useLang();
  return (
    <div className="nf">
      <div className="nf__bg" aria-hidden="true"><div className="ui-blob ui-blob--p" /><div className="ui-blob ui-blob--s" /><div className="ui-dots" /></div>
      <div className="nf__in">
        <div className="nf__text">
          <p className="nf__kicker"><span className="nf__dot" aria-hidden="true" />{tr(lang, UI.notFoundKicker)} 404</p>
          <h1 className="disp nf__h1">{tr(lang, UI.notFoundA)}<span className="ui-grad-text">{tr(lang, UI.notFoundB)}</span></h1>
          <p className="nf__lead">{tr(lang, UI.notFoundText)}</p>
          <div className="nf__search"><SearchBox setup={search} variant="large" /></div>
          <div className="nf__actions">
            <LinkButton variant="primary" icon={House} className="tap ui-cta" href={href.home}>{tr(lang, UI.goHome)}</LinkButton>
            <LinkButton variant="secondary" icon={LayoutGrid} className="tap" href={href.parts}>{tr(lang, SHELL.allCategories)}</LinkButton>
            <LinkButton variant="secondary" icon={Wrench} className="tap" href={href.builder}>PC Builder</LinkButton>
          </div>
          <p className="nf__chips-title" aria-hidden="true">{tr(lang, UI.categories)}</p>
          <nav aria-label={tr(lang, UI.categoryShortcuts)} className="nf__chips">
            {GROUPS.flatMap((g) => g.cats).map((cat) => <a key={cat} className="ui-chip" href={href.category(cat)}>{tr(lang, CATS[cat].name)}</a>)}
          </nav>
        </div>
        {/* The drawing's «404» is the page's only text that is exactly «404» (model/mouse specs look for it), so the kicker keeps «Σφάλμα 404» as one text. */}
        <div className="nf__art" aria-hidden="true">
          <Suspense fallback={null}><NotFoundArt /></Suspense>
        </div>
      </div>
    </div>
  );
}

/**
 * Footer (V4, Main 538–554, A §3): the name in the display face with the tagline, three link columns (tools,
 * categories, the site's pages: soft text, no underline), then a bottom row with the licence line (decision 15: the
 * owner's name, not the board's «PioFthina.gr»), the sources' update times (D9: the status card moved here, its
 * stale-source warning kept) and «Οι τιμές έχουν ΦΠΑ». The language switch is in the header and the «⋯» sheet.
 * Links exist only when their page does (navLinks.ts).
 */
export function Footer({ sources, staleIn }: { sources: SourceTimes; staleIn?: StaleIn }) {
  const lang = useLang();
  const nav = (id: 'guide' | 'deals') => NAV.find((n) => n.id === id)!;
  const tools: { label: Text; href: string }[] = [
    { label: { el: 'PC Builder', en: 'PC Builder' }, href: href.builder },
    { label: SHELL.sheetGuide, href: nav('guide').href },
    ...(COMPARE_ENABLED ? [{ label: CMP.trayLabel, href: '/compare' }] : []),
    ...(nav('deals').enabled ? [{ label: nav('deals').label, href: nav('deals').href }] : []),
  ];
  const cats = (['gpu', 'cpu', 'monitor'] as const).filter((c) => REGISTRY[c].visible).map((c) => ({ label: CATS[c].name, href: href.category(c) }));
  const site: { label: Text; href: string }[] = [
    { label: UI.about, href: '/about' },
    { label: PAGE['how-prices'].title, href: '/how-prices' },
    { label: UI.contact, href: '/contact' },
    { label: UI.privacy, href: '/privacy' },
    ...(has('terms') ? [{ label: SHELL.terms, href: '/terms' }] : []),
    { label: SHELL.reportPhoto, href: '/about#photos' },
  ];
  const column = (title: Text, links: { label: Text; href: string }[]) => (
    <nav aria-label={tr(lang, title)} className="shell-foot__col">
      <h2>{tr(lang, title)}</h2>
      <ul>
        {links.map((l) => <li key={l.href}><a href={l.href}>{tr(lang, l.label)}</a></li>)}
      </ul>
    </nav>
  );
  return (
    <footer className="shell-foot">
      <div className="shell-foot__grid">
        <div className="shell-foot__brand">
          <Wordmark className="shell-foot__logo" />
          <p>{tr(lang, SHELL.footerTagline)}</p>
        </div>
        {column(SHELL.footerTools, tools)}
        {column(SHELL.categories, [...cats, { label: SHELL.allCategories, href: href.parts }])}
        {column(SHELL.footerSite, site)}
      </div>
      <div className="shell-foot__bottom">
        <p>© 2026 {tr(lang, OWNER_NAME)} · {tr(lang, UI.notAffiliated)}</p>
        <div className="shell-foot__status">
          <StatusLine sources={sources} staleIn={staleIn} />
          <p>{tr(lang, SHELL.pricesIncludeVat)}</p>
        </div>
      </div>
    </footer>
  );
}
