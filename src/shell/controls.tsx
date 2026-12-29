import { Moon, Settings, Sun } from 'lucide-react';
import { lazy, Suspense, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { setLang, tr, useLang } from '../lib/i18n';
import { crossFade } from '../lib/router';
import { Button } from '../ui/Button';
import { UI } from '../ui/strings';
import { useLeave } from '../ui/useLeave';
import { SHELL } from './texts';

/**
 * Run a theme or language change with every element's own transition off (plan A4, rule 3): the whole page cross-fades
 * to the new look at once instead (QA M13).
 */
export function withoutTransitions(change: () => void) {
  const html = document.documentElement;
  const mine = ++switching;
  html.setAttribute('data-switching', '');
  // A second switch skips the first one's fade: only the latest one lifts the guard.
  void crossFade(change).then(() => requestAnimationFrame(() => requestAnimationFrame(() => mine === switching && html.removeAttribute('data-switching'))));
}
let switching = 0;

/** Switches the whole site's language. Header: one 40 px square showing the current one ("EL" / "EN"); `wide` (the parts page): the other language's name. */
export function LangSwitch({ wide = false }: { wide?: boolean }) {
  const lang = useLang();
  const next = lang === 'el' ? 'en' : 'el';
  // The header's button names the current language; its label (and the click) go to the other one.
  if (!wide) return (
    <button type="button" onClick={() => withoutTransitions(() => setLang(next))} className="shell-ib">
      <span aria-hidden="true">{lang === 'el' ? 'EL' : 'EN'}</span>
      <span className="sr-only" lang={next}>{tr(lang, UI.toEnglish)}</span>
    </button>
  );
  return (
    <Button variant="secondary" aria-label={tr(lang, UI.toEnglish)} lang={next} onClick={() => withoutTransitions(() => setLang(next))}>
      {next === 'en' ? 'English' : 'Ελληνικά'}
    </Button>
  );
}

// The theme painted now (data-theme on <html>, set before the first paint and kept by src/lib/theme.ts), not the
// stored choice: with «Συσκευή» the button still has to know which one the page shows.
const watchTheme = (cb: () => void) => {
  const o = new MutationObserver(cb);
  o.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  return () => o.disconnect();
};
const painted = () => (document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark');

/** Desktop (> 1100 px, decision 14 / C8): one click flips between dark and light; the 3-way choice is in the gear and the «⋯» sheet. */
export function ThemeToggle() {
  const lang = useLang();
  const now = useSyncExternalStore(watchTheme, painted, () => 'dark' as const);
  const Icon = now === 'dark' ? Moon : Sun;
  return (
    <button
      type="button"
      aria-label={tr(lang, now === 'dark' ? SHELL.themeToLight : SHELL.themeToDark)}
      // theme.ts loads on the click, not in the entry chunk (it is the after-paint chunk's).
      onClick={() => import('../lib/theme').then((m) => withoutTransitions(() => m.setTheme(now === 'dark' ? 'light' : 'dark')))}
      className="shell-ib shell-wide"
    >
      <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
    </button>
  );
}

// The settings load with the first open: the gear and the «⋯» sheet share the chunk.
const SettingsPanel = lazy(() => import('./ThemeRadios'));

/** Tablet and narrow desktop (768–1100 px, NavHdr w=t): the gear opens theme + language. Esc or a click outside closes it. */
export function SettingsMenu() {
  const lang = useLang();
  const [open, setOpen] = useState(false);
  const { leaving, close, cancel } = useLeave(() => setOpen(false));
  const box = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      close();
      btn.current?.focus();
    };
    const away = (e: PointerEvent) => !box.current?.contains(e.target as Node) && close();
    // A resize past 1100 px hides the gear: close its popover with it.
    const wide = matchMedia('(min-width: 1101px)');
    const onWide = () => wide.matches && setOpen(false);
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', away);
    wide.addEventListener('change', onWide);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', away);
      wide.removeEventListener('change', onWide);
    };
  }, [open, close]);
  return (
    <div ref={box} className="shell-narrow relative" onBlur={(e) => open && e.relatedTarget && !box.current?.contains(e.relatedTarget as Node) && close()}>
      <button ref={btn} type="button" aria-expanded={open && !leaving} aria-haspopup="dialog" aria-label={tr(lang, SHELL.settings)} className="shell-ib" onClick={() => (!open ? setOpen(true) : leaving ? cancel() : close())}>
        <Settings className="h-[18px] w-[18px]" aria-hidden="true" />
      </button>
      {open && (
        <div role="dialog" aria-label={tr(lang, SHELL.settingsTitle)} className={`shell-pop ${leaving ? 'ui-leave-pop pointer-events-none' : 'ui-enter-pop'}`}>
          <Suspense fallback={null}>
            <SettingsPanel focus />
          </Suspense>
        </div>
      )}
    </div>
  );
}
