// The theme and language settings as the boards' segmented controls (NavHdr gear popover, NavMob «⋯» sheet):
// «Σκούρο | Φωτεινό | Συσκευή» and «Ελληνικά | English». Each is a radio group (src/ui/Segmented.tsx: arrows move
// and choose, Tab leaves). Loaded with the first open of the gear (controls.tsx) or the «⋯» sheet (MoreMenu.tsx).
import { useEffect, useRef } from 'react';
import { setLang, tr, useLang } from '../lib/i18n';
import { setTheme, useTheme, type ThemeChoice } from '../lib/theme';
import { Segmented } from '../ui/Segmented';
import { UI } from '../ui/strings';
import { withoutTransitions } from './controls';
import { SHELL } from './texts';

/** A setting's small uppercase label (board `.lbl`). */
export const SettingLabel = ({ children }: { children: string }) => <span className="shell-lbl" aria-hidden="true">{children}</span>;

export function ThemeSeg() {
  const lang = useLang();
  const theme = useTheme();
  return (
    <Segmented<ThemeChoice>
      label={tr(lang, UI.theme)}
      value={theme}
      onChange={(v) => withoutTransitions(() => setTheme(v))}
      options={[
        { v: 'dark', label: tr(lang, UI.themeDark) },
        { v: 'light', label: tr(lang, UI.themeLight) },
        { v: 'system', label: tr(lang, SHELL.themeDevice) },
      ]}
    />
  );
}

export function LangSeg() {
  const lang = useLang();
  return (
    <Segmented<'el' | 'en'>
      label={tr(lang, UI.language)}
      value={lang}
      onChange={(v) => withoutTransitions(() => setLang(v))}
      options={[
        { v: 'el', label: <span lang="el">Ελληνικά</span> },
        { v: 'en', label: <span lang="en">English</span> },
      ]}
    />
  );
}

/** The gear popover's body (tablet header, ≤ 1100 px): theme, then language. */
export default function SettingsPanel({ focus = false }: { focus?: boolean }) {
  const lang = useLang();
  const box = useRef<HTMLDivElement>(null);
  // Opened from its button: focus lands on the current theme (the group's one Tab stop).
  useEffect(() => {
    if (focus) box.current?.querySelector<HTMLElement>('[aria-checked=true]')?.focus();
  }, [focus]);
  return (
    <div ref={box} className="flex flex-col">
      <SettingLabel>{tr(lang, UI.theme)}</SettingLabel>
      <ThemeSeg />
      <SettingLabel>{tr(lang, UI.language)}</SettingLabel>
      <LangSeg />
    </div>
  );
}
