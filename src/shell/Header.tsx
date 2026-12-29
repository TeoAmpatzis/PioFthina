import { ArrowLeft, ChevronDown, Ellipsis, Heart, LayoutGrid, Search } from 'lucide-react';
import { lazy, Suspense, useEffect, useId, useRef, useState } from 'react';
import { tr, useLang } from '../lib/i18n';
import { afterFirstPaint } from '../lib/paint';
import type { Category } from '../types';
import { Button } from '../ui/Button';
import { Wordmark } from '../ui/logos';
import { SearchBox, type SearchSetup } from '../ui/SearchBox';
import { UI } from '../ui/strings';
import { closeDialogAfterExit, useLeave } from '../ui/useLeave';
import { LangSwitch, SettingsMenu, ThemeToggle } from './controls';
import type { Current } from './MegaMenu';
import { href } from './nav';
import { ListBadgeSlot } from './ListBadge';
import { NAV } from './navLinks';
import { SHELL } from './texts';
import './shell.css';

const MoreMenu = lazy(() => import('./MoreMenu'));
// The menu is a chunk of its own (most visits never open it); a pointer over or focus on its button starts the download.
const loadMenu = () => import('./MegaMenu');
const MegaMenu = lazy(() => loadMenu().then((m) => ({ default: m.MegaMenu })));

/**
 * The site header (V4 boards: Main 185–197, NavHdr, NavMob, Cats): one glass bar, sticky, 58 px with 40 px controls.
 * On the home it floats over the hero (`float`: it takes no room of its own).
 *   > 1100 px: logo · Κατηγορίες ▾ · search · Οδηγός · PC Builder · Προσφορές · ♥ · theme (one click) · EL/EN
 *   1024–1100: the same with a gear (theme + language) in place of theme and EL/EN (decision 14)
 *   768–1023 (H_T): 44 px controls, the search collapses to an icon that opens the search panel
 *   < 768 (NavMob): symbol (+ name from 380 px) · a search field that opens the panel · «⋯»; the bottom bar holds the rest
 * A link whose page is not in this build is left out (navLinks.ts). A skip link is the first Tab stop (UX-05).
 * The menu opens on click, Enter, Space or ↓; the keyboard ones focus its filter, a pointer or touch focuses nothing.
 * It closes on Esc (focus back to its button), an outside click, focus leaving it, the scrim or a pick.
 */
export function Header({
  current,
  search,
  prices,
  float = false,
  menuOpen: initialMenu = false,
  phoneSearchOpen = false,
  phoneSearchQuery = '',
}: {
  current: Current;
  search: SearchSetup;
  /** Listings per category (the manifest): the menu's «N τιμές». */
  prices?: Partial<Record<Category, number>>;
  float?: boolean;
  menuOpen?: boolean;
  phoneSearchOpen?: boolean;
  /** Catalogue only: text already typed in the phone search panel. */
  phoneSearchQuery?: string;
}) {
  const lang = useLang();
  const [menu, setMenu] = useState(initialMenu);
  const [phoneSearch, setPhoneSearch] = useState(phoneSearchOpen);
  const [phoneShown, setPhoneShown] = useState(phoneSearchOpen); // the panel's content stays until the dialog has closed (its exit plays)
  const { leaving: menuLeaving, close: closeMenu, cancel: keepMenu } = useLeave(() => setMenu(false));
  const [more, setMore] = useState(false);
  const [byKeys, setByKeys] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const btnRef = useRef<HTMLButtonElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const searchBtn = useRef<HTMLButtonElement | null>(null);
  const phoneDialogRef = useRef<HTMLDialogElement>(null);
  const list = NAV.find((n) => n.id === 'list' && n.enabled);

  useEffect(() => {
    const dialog = phoneDialogRef.current;
    if (!dialog) return;
    if (!phoneSearch) {
      return dialog.open ? closeDialogAfterExit(dialog, 'ui-enter-fade', 'ui-leave-fade pointer-events-none') : undefined;
    }
    dialog.showModal();
    dialog.querySelector('input')?.focus();
    // The panel serves phones and tablets; from 1024 px the header has its own search box.
    const desktop = window.matchMedia('(min-width: 1024px)');
    const closeOnDesktop = () => desktop.matches && setPhoneSearch(false);
    desktop.addEventListener('change', closeOnDesktop);
    return () => desktop.removeEventListener('change', closeOnDesktop);
  }, [phoneSearch]);

  // Download the menu's code once the first frame is on screen, so a first open never shows an empty panel.
  useEffect(() => afterFirstPaint(() => void loadMenu()), []);

  useEffect(() => {
    if (!menu) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeMenu();
        btnRef.current?.focus();
      }
    };
    const away = (e: PointerEvent) => !boxRef.current?.contains(e.target as Node) && closeMenu();
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', away);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', away);
    };
  }, [menu, closeMenu]);

  const openMenuWithKeys = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowDown') return;
    e.preventDefault();
    setByKeys(true);
    keepMenu(); // a menu that is still leaving stays open
    setMenu(true);
  };
  /** The tablet icon and the phone field open the same search panel; focus goes back to the one that opened it. */
  const openSearch = (e: React.MouseEvent<HTMLButtonElement>) => {
    searchBtn.current = e.currentTarget;
    setPhoneShown(true);
    setPhoneSearch(true);
  };

  return (
    <header className={`shell-header${float ? ' shell-header--float' : ''}`}>
      <a href="#main" className="ui-btn ui-btn--primary sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50">
        {tr(lang, UI.skip)}
      </a>
      {/* Below the bar, above the page: the page dims while the menu is open (Cats line 231). */}
      {menu && <div className={`shell-scrim ${menuLeaving ? 'ui-leave-fade' : 'ui-enter-fade'}`} aria-hidden="true" />}
      <div ref={boxRef} className="shell-wrap">
        <div className="shell-bar">
          <a href={href.home} aria-label={tr(lang, UI.homeLink)} className="shell-logo">
            <Wordmark className="shell-logo__mark" />
          </a>

          <button
            ref={btnRef}
            type="button"
            aria-expanded={menu}
            aria-controls={menuId}
            onClick={(e) => {
              setByKeys(e.detail === 0);
              if (!menu) setMenu(true);
              else if (menuLeaving) keepMenu();
              else closeMenu();
            }}
            onKeyDown={openMenuWithKeys}
            onPointerEnter={loadMenu}
            onFocus={loadMenu}
            className="shell-cat"
          >
            <LayoutGrid className="h-[17px] w-[17px]" aria-hidden="true" />
            {tr(lang, SHELL.categories)}
            <ChevronDown className="shell-cat__chev h-[14px] w-[14px]" strokeWidth={2.8} aria-hidden="true" />
          </button>

          <div className="shell-search header-search">
            <SearchBox setup={search} />
          </div>
          <button type="button" aria-haspopup="dialog" className="shell-ib shell-search-icon" onClick={openSearch}>
            <Search className="h-[18px] w-[18px]" aria-hidden="true" />
            <span className="sr-only">{tr(lang, UI.search)}</span>
          </button>
          <button type="button" aria-haspopup="dialog" className="shell-search-field" onClick={openSearch}>
            <Search className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
            <span className="truncate">{tr(lang, SHELL.searchShort)}</span>
          </button>

          <span className="shell-links">
            {NAV.filter((n) => n.enabled && n.id !== 'list').map((n) => (
              <a key={n.id} href={n.href} aria-current={current === n.id ? 'page' : undefined} className="shell-link">
                {tr(lang, n.label)}
              </a>
            ))}
          </span>
          {list && (
            <a
              href={list.href}
              aria-label={tr(lang, list.label)}
              aria-current={current === 'list' ? 'page' : undefined}
              className="shell-ib shell-heart"
            >
              <Heart className="h-[18px] w-[18px]" fill="none" aria-hidden="true" />
              <ListBadgeSlot id="list-drops-header" />
            </a>
          )}
          <ThemeToggle />
          <span className="shell-wide">
            <LangSwitch />
          </span>
          <SettingsMenu />
          <button type="button" aria-haspopup="dialog" className="shell-ib shell-more" onClick={() => setMore(true)}>
            <Ellipsis className="h-5 w-5" aria-hidden="true" />
            <span className="sr-only">{tr(lang, SHELL.moreButton)}</span>
          </button>
        </div>

        {menu && (
          <div
            ref={panelRef}
            className={`shell-menu ${menuLeaving ? 'ui-leave-pop pointer-events-none' : 'ui-enter-pop'}`}
            onBlur={(e) => {
              const to = e.relatedTarget as Node | null;
              if (to && !panelRef.current?.contains(to) && to !== btnRef.current) closeMenu();
            }}
          >
            <Suspense fallback={<div className="shell-mega" style={{ height: 380 }} />}>
              <MegaMenu id={menuId} current={current} prices={prices} onPick={closeMenu} focus={byKeys} />
            </Suspense>
          </div>
        )}
      </div>

      {more && (
        <Suspense fallback={null}>
          <MoreMenu onClose={() => setMore(false)} />
        </Suspense>
      )}

      <dialog
        ref={phoneDialogRef}
        aria-label={tr(lang, UI.search)}
        onClose={() => {
          setPhoneShown(false);
          setPhoneSearch(false);
          searchBtn.current?.focus();
        }}
        onKeyDownCapture={(e) => {
          if (e.key === 'Tab') {
            const controls = [...e.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled), input, a[href]:not([tabindex="-1"])')];
            const first = controls[0];
            const last = controls[controls.length - 1];
            if (e.shiftKey && document.activeElement === first || !e.shiftKey && document.activeElement === last) {
              e.preventDefault();
              (e.shiftKey ? last : first)?.focus();
            }
          }
          if (e.key !== 'Escape') return;
          const input = e.target as HTMLElement;
          if (input.getAttribute('role') === 'combobox' && input.getAttribute('aria-expanded') === 'true') return;
          e.preventDefault();
          setPhoneSearch(false);
        }}
        className="shell-search-dialog ui-enter-fade bg-page text-fg backdrop:bg-page/80"
      >
        {phoneShown && <>
          <div className="flex items-start gap-1 border-b border-line bg-panel p-2">
            <Button variant="ghost" icon={ArrowLeft} iconOnly onClick={() => setPhoneSearch(false)}>
              {tr(lang, UI.back)}
            </Button>
            <div className="min-w-0 flex-1">
              <SearchBox setup={{ ...search, go: (target) => { setPhoneSearch(false); search.go(target); } }} variant="panel" autoFocus initialOpen initialQuery={phoneSearchQuery} />
            </div>
          </div>
        </>}
      </dialog>
    </header>
  );
}
