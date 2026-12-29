import { ArrowRight, Clock, Search, X, type LucideIcon } from 'lucide-react';
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { categoryIntent, suggest } from '../lib/categoryIntent';
import { tr, useLang, type Text } from '../lib/i18n';
import { formatPrice } from '../lib/format';
import { useQuery } from '../lib/router';
import { matchCategories, type PreparedIndex } from '../lib/search';
import { clearSearches, completions, forgetSearch, readSearches, recordSearch, searchedTerm, showsRecent } from '../lib/searchHistory';
import type { Category } from '../types';
import { UI, num } from './strings';
import { useLeave } from './useLeave';

export interface SearchSetup {
  /** Starts loading the index (called on hover, focus or touch); resolves to the prepared index. */
  load: () => Promise<PreparedIndex>;
  sections: { id: Category | 'builder'; name: Text; icon: LucideIcon; words: string[] }[];
  href: {
    section: (id: Category | 'builder') => string;
    model: (cat: Category, slug: string) => string;
    all: (cat: Category, q: string) => string;
    maker: (cat: Category, maker: string) => string;
  };
  /** Opens a link (the router's navigate at Stop 3). */
  go: (href: string) => void;
}

interface Opt {
  id: string;
  href: string;
  kind: 'section' | 'model' | 'all' | 'maker' | 'completion' | 'recent';
  label: string;
  meta?: string;
  icon?: LucideIcon;
  /** The search to remember when this is chosen (a submitted search: a completion, a recent one, «all in …»); none for a page or a maker. */
  rec?: string;
  /** A completion shows what was typed dimmer and the rest bold. */
  typed?: string;
}

/**
 * The global search (combobox pattern, WAI-ARIA 1.2): suggestions grouped by category as you type, ↑/↓ to
 * move, Enter to open, Esc to close (then to clear). The index loads on first hover/focus/touch only.
 * Categories (and the PC Builder) answer at once, before the index arrives.
 */
export function SearchBox({
  setup,
  variant = 'header',
  initialQuery = '',
  initialOpen = false,
  autoFocus = false,
}: {
  setup: SearchSetup;
  variant?: 'header' | 'large' | 'panel';
  initialQuery?: string;
  initialOpen?: boolean;
  autoFocus?: boolean;
}) {
  const lang = useLang();
  const [q, setQ] = useState(initialQuery);
  // On the results page the field keeps the searched words, to correct them; typing is replaced only when the address's `q` changes.
  const query = useQuery();
  const searched = searchedTerm(location.pathname, query);
  const [followed, setFollowed] = useState('');
  if (searched !== followed) {
    setFollowed(searched);
    if (searched) setQ(searched); // leaving the page keeps what the field holds, as before
  }
  const [open, setOpen] = useState(initialOpen);
  const [index, setIndex] = useState<PreparedIndex | null>(null);
  const [active, setActive] = useState(-1);
  // «Πρόσφατα»: read when the box gets focus, or at mount for a box that starts open (the phone panel), never at load: this box is in the first download.
  const [recent, setRecent] = useState<string[]>(() => (initialOpen ? readSearches() : []));
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const loading = useRef(false);
  // The header's dropdown fades out on Esc and an outside click; the in-flow 'panel' closes at once. Every open goes through openBox.
  const { leaving, close: fadeOut, cancel } = useLeave(() => setOpen(false));
  const openBox = () => {
    cancel();
    setOpen(true);
  };
  const closeBox = variant === 'panel' ? () => setOpen(false) : fadeOut;
  const closeRef = useRef(closeBox);
  useEffect(() => {
    closeRef.current = closeBox;
  });

  const warm = useCallback(() => {
    if (loading.current) return;
    loading.current = true;
    setup.load().then(setIndex, () => {
      loading.current = false;
    });
  }, [setup]);
  // A box that opens pre-filled (catalogue, phone panel) loads the index at once.
  useEffect(() => {
    if (initialOpen || initialQuery) warm();
  }, [initialOpen, initialQuery, warm]);
  useEffect(() => {
    const away = (e: PointerEvent) => !wrapRef.current?.contains(e.target as Node) && closeRef.current();
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, []);

  // A whole query that names a category leads the sections, with its filters («μητρική am5» → /mobo?socket=am5).
  const intent = useMemo(() => categoryIntent(q), [q]);
  const sectionHits = useMemo(() => {
    const hits = matchCategories(q, setup.sections.map((s) => ({ cat: s.id, words: [tr('el', s.name), tr('en', s.name), ...s.words] })));
    return intent && !hits.includes(intent.cat) ? [intent.cat, ...hits] : hits;
  }, [q, setup.sections, intent]);
  // `term`: the words the groups were found with (without a category's name: «οθόνη samsung»).
  const { q: term, groups } = useMemo(() => (index && q.trim() ? suggest(index, q) : { q, groups: [] }), [index, q]);

  const sectionOf = (id: Category | 'builder') => setup.sections.find((s) => s.id === id)!;
  const opts: { title?: string; icon?: LucideIcon; items: Opt[] }[] = [];
  const typing = q.trim().length > 0;
  const searchHref = (s: string) => `/search?q=${encodeURIComponent(s)}`;
  const recentShown = showsRecent(q, searched) && recent.length > 0;
  if (recentShown) {
    // The title and the «Καθαρισμός» button sit above the listbox, not in it (a button is not an option).
    opts.push({ items: recent.map((r, i) => ({ id: `r-${i}`, href: searchHref(r), kind: 'recent', label: r, icon: Clock, rec: r })) });
  }
  const suggested = typing ? completions(q, groups.flatMap((g) => g.hits.map((h) => h.name))) : [];
  if (suggested.length) {
    const typed = q.trim();
    opts.push({
      title: tr(lang, UI.searchSuggest),
      items: suggested.map((s, i) => ({ id: `c-${i}`, href: searchHref(s), kind: 'completion', label: s, icon: Search, rec: s, typed: s.toLowerCase().startsWith(typed.toLowerCase()) ? s.slice(0, typed.length) : '' })),
    });
  }
  if (sectionHits.length) {
    opts.push({
      title: tr(lang, UI.categories),
      items: sectionHits.map((id) => ({ id: `s-${id}`, href: id === intent?.cat ? intent.href : setup.href.section(id), kind: 'section', label: tr(lang, sectionOf(id).name), icon: sectionOf(id).icon })),
    });
  }
  for (const g of groups) {
    const s = sectionOf(g.cat);
    opts.push({
      title: tr(lang, s.name),
      icon: s.icon,
      items: [
        ...g.makers.map((m) => ({ id: `k-${g.cat}-${m}`, href: setup.href.maker(g.cat, m), kind: 'maker' as const, label: m, meta: tr(lang, UI.maker) })),
        ...g.hits.map((h, i) => ({
          id: `m-${g.cat}-${i}`,
          href: setup.href.model(g.cat, h.slug),
          kind: 'model' as const,
          label: h.name,
          meta: `${tr(lang, UI.from)} ${formatPrice(h.price, lang)}`,
        })),
        ...(g.total > g.hits.length
          ? [{ id: `a-${g.cat}`, href: setup.href.all(g.cat, term), kind: 'all' as const, rec: q.trim(), label: `${tr(lang, UI.seeAllIn)} ${tr(lang, s.name)} (${num(lang, g.total)})` }]
          : []),
      ],
    });
  }
  const flat = opts.flatMap((g) => g.items);
  const shown = open && (typing || recent.length > 0);
  const activeOpt = active >= 0 && active < flat.length ? flat[active] : null;

  /** Opens a choice; a submitted search is remembered first. */
  const choose = (o: { href: string; rec?: string }) => {
    if (o.rec) recordSearch(o.rec);
    setOpen(false);
    setup.go(o.href);
  };
  const forget = (r: string) => {
    forgetSearch(r);
    setRecent(readSearches());
    setActive(-1);
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      openBox();
      if (!flat.length) return;
      setActive((a) => (e.key === 'ArrowDown' ? (a + 1) % flat.length : a <= 0 ? flat.length - 1 : a - 1));
    } else if (e.key === 'Enter') {
      const target: { href: string; rec?: string } | null = activeOpt ?? (typing ? { href: searchHref(q.trim()), rec: q.trim() } : null);
      if (target) {
        e.preventDefault();
        choose(target);
      }
    } else if (e.key === 'Delete' && activeOpt?.kind === 'recent' && shown) {
      // The ✕ on a row is pointer-only (a button inside an option is not allowed): Delete is its keyboard way.
      e.preventDefault();
      forget(activeOpt.rec!);
    } else if (e.key === 'Escape') {
      // A search field clears itself on Esc in Chrome; the first Esc should only close the suggestions.
      e.preventDefault();
      if (open && (q || recent.length)) closeBox();
      else setQ('');
      setActive(-1);
    }
  };

  const large = variant === 'large';
  return (
    <div ref={wrapRef} className="relative w-full" onPointerEnter={warm} onTouchStart={warm}>
      <div className="relative">
        <Search className={`pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint ${large ? 'h-5 w-5' : 'h-4 w-4'}`} aria-hidden="true" />
        <input
          ref={inputRef}
          type="search"
          role="combobox"
          aria-expanded={shown && !leaving}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={shown && activeOpt ? `${listId}-${activeOpt.id}` : undefined}
          aria-label={tr(lang, UI.searchLabel)}
          placeholder={tr(lang, UI.searchPlaceholder)}
          autoFocus={autoFocus}
          value={q}
          onFocus={() => {
            warm();
            setRecent(readSearches());
            openBox();
          }}
          onChange={(e) => {
            setQ(e.target.value);
            openBox();
            setActive(-1);
          }}
          onKeyDown={onKey}
          className={`ui-field pl-9 pr-9 [&::-webkit-search-cancel-button]:hidden ${large ? 'min-h-12 text-base' : ''}`}
        />
        {q && (
          <button
            type="button"
            className="tap-square absolute right-1 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-md text-faint hover:text-fg"
            onClick={() => {
              setQ('');
              inputRef.current?.focus();
            }}
          >
            <X className="h-4 w-4" aria-hidden="true" />
            <span className="sr-only">{tr(lang, UI.clearSearch)}</span>
          </button>
        )}
      </div>
      {shown && (
        <div
          className={`ui-pop ${leaving ? 'ui-leave-pop pointer-events-none' : 'ui-enter-pop'} z-40 mt-2 overflow-y-auto p-1.5 ${variant === 'panel' ? 'relative max-h-none border-0 shadow-none' : 'absolute inset-x-0 max-h-[min(70vh,32rem)]'}`}
        >
          {recentShown && (
            <div className="flex items-center justify-between px-2.5 pb-1 pt-2">
              <span id={`${listId}-recent`} className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-faint">{tr(lang, UI.searchRecent)}</span>
              <button
                type="button"
                aria-label={tr(lang, UI.searchRecentClearAll)}
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => {
                  clearSearches();
                  setRecent([]);
                  setActive(-1);
                  inputRef.current?.focus();
                }}
                className="tap rounded px-1 text-xs font-semibold uppercase tracking-wide text-muted hover:text-fg"
              >
                {tr(lang, UI.searchRecentClear)}
              </button>
            </div>
          )}
          <ul id={listId} role="listbox" aria-label={tr(lang, UI.search)} {...(!typing && { 'aria-labelledby': `${listId}-recent` })}>
            {opts.map((g, gi) => (
              <li key={gi} role="presentation" className={gi > 0 ? 'mt-1 border-t border-line pt-1' : ''}>
                {g.title && (
                  <div id={`${listId}-g${gi}`} className="flex items-center gap-1.5 px-2.5 pb-1 pt-2 text-xs font-semibold uppercase tracking-wide text-faint" role="presentation">
                    {g.icon && <g.icon className="h-3.5 w-3.5" aria-hidden="true" />}
                    {g.title}
                  </div>
                )}
                <ul role="group" {...(g.title ? { 'aria-labelledby': `${listId}-g${gi}` } : { 'aria-label': tr(lang, UI.searchRecent) })}>
                  {g.items.map((o) => {
                    const i = flat.indexOf(o);
                    const isActive = i === active;
                    return (
                      <li
                        key={o.kind === 'all' ? o.id : o.href}
                        id={`${listId}-${o.id}`}
                        role="option"
                        aria-selected={isActive}
                        onPointerEnter={() => setActive(i)}
                        onPointerDown={(e) => e.preventDefault()}
                        onClick={() => choose(o)}
                        className={`ui-swap tap flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-sm ${isActive ? 'bg-brand-subtle text-accent' : 'text-fg'}`}
                      >
                        {o.icon && <o.icon className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />}
                        <span className={`min-w-0 flex-1 ${o.kind === 'all' ? 'font-medium text-accent' : 'truncate'}`}>
                          {o.kind === 'completion' ? <><span className="text-muted">{o.typed}</span><strong>{o.label.slice((o.typed ?? '').length)}</strong></> : o.label}
                        </span>
                        {o.kind === 'recent' && (
                          <span
                            aria-hidden="true"
                            title={tr(lang, UI.searchRecentRemove)}
                            onPointerDown={(e) => e.preventDefault()}
                            onClick={(e) => {
                              e.stopPropagation();
                              forget(o.rec!);
                            }}
                            className="grid h-6 w-6 shrink-0 place-items-center rounded text-faint hover:text-fg"
                          >
                            <X className="h-3.5 w-3.5" />
                          </span>
                        )}
                        {o.meta && <span className="ui-num shrink-0 text-xs text-muted">{o.meta}</span>}
                        {(o.kind === 'all' || o.kind === 'section') && <ArrowRight className="h-4 w-4 shrink-0 text-faint" aria-hidden="true" />}
                      </li>
                    );
                  })}
                </ul>
              </li>
            ))}
          </ul>
          {typing && !(index && !flat.length) && (
            <a href={searchHref(q.trim())} tabIndex={-1} className="tap flex items-center justify-between rounded-md px-2.5 py-3 text-sm font-semibold text-accent" onClick={() => { recordSearch(q.trim()); setOpen(false); }}>{tr(lang, { el: 'Όλα τα αποτελέσματα', en: 'View all results' })}<ArrowRight className="h-4 w-4" aria-hidden="true" /></a>
          )}

          {typing && !index && <p className="px-2.5 py-2 text-sm text-faint">{tr(lang, UI.searchLoading)}</p>}
          {typing && index && !flat.length && (
            <p className="px-2.5 py-2 text-sm text-muted">
              {tr(lang, UI.searchNone)} «{q.trim()}»
            </p>
          )}
        </div>
      )}
    </div>
  );
}
