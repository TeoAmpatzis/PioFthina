// The phone's two bottom sheets (NavMob variant b), loaded when first opened (the buttons that open them are in the
// entry): «Φτιάξε PC» (bottom bar) and «⋯ Περισσότερα» (header).
import { Columns2 } from 'lucide-react';
import { createPortal } from 'react-dom';
import { readBuild } from '../lib/buildStore';
import { COMPARE_ENABLED } from '../lib/compare/flag';
import { MAX_ITEMS } from '../lib/compare/refs';
import { useCompare } from '../lib/compare/session';
import { CMP } from '../lib/compare/strings';
import { tr, useLang, type Text } from '../lib/i18n';
import { APP_SEGMENTS } from '../lib/routes';
import { SLOTS } from '../lib/slots';
import { BottomSheet } from '../ui/overlays';
import { UI } from '../ui/strings';
import { NAV } from './navLinks';
import { LangSeg, SettingLabel, ThemeSeg } from './ThemeRadios';
import { PAGE, SHELL } from './texts';

/** The builder's required parts (the fans are optional): the «N από 8» of the build in progress, as SummaryBar counts them. */
const CORE = SLOTS.filter((s) => s !== 'fan');

export function BuildSheet({ onClose }: { onClose: () => void }) {
  const lang = useLang();
  const parts = readBuild().parts;
  const done = CORE.filter((s) => parts[s]).length;
  const builderText = tr(lang, SHELL.sheetBuilderText) + (done ? ` ${tr(lang, SHELL.sheetBuildProgress).replace('{n}', String(done)).replace('{of}', String(CORE.length))}` : '');
  return (
    <BottomSheet open title={tr(lang, SHELL.tabBuild)} onClose={onClose}>
      <ul className="flex flex-col gap-2.5">
        <li>
          <a href={NAV.find((n) => n.id === 'guide')!.href} onClick={onClose} className="shell-choice shell-choice--lead">
            <strong>{tr(lang, SHELL.sheetGuide)}</strong>
            <span>{tr(lang, SHELL.sheetGuideText)}</span>
          </a>
        </li>
        <li>
          <a href={NAV.find((n) => n.id === 'builder')!.href} onClick={onClose} className="shell-choice">
            <strong>{tr(lang, SHELL.sheetBuilder)}</strong>
            <span>{builderText}</span>
          </a>
        </li>
      </ul>
    </BottomSheet>
  );
}

const hasTerms = (APP_SEGMENTS as readonly string[]).includes('terms');

export default function MoreMenu({ onClose }: { onClose: () => void }) {
  const lang = useLang();
  const cmp = useCompare();
  const compared = cmp.active ? cmp.groups[cmp.active]?.length ?? 0 : 0;
  const info: { key: string; to: string; label: Text }[] = [
    { key: 'prices', to: '/how-prices', label: PAGE['how-prices'].title },
    { key: 'about', to: '/about', label: UI.about },
    { key: 'contact', to: '/contact', label: UI.contact },
    { key: 'privacy', to: '/privacy', label: UI.privacy },
    ...(hasTerms ? [{ key: 'terms', to: '/terms', label: SHELL.terms }] : []),
    { key: 'report', to: '/contact', label: SHELL.reportError },
  ];
  // In the body, not in the header: the header is a z-30 stacking context and the compare tray (z-30, later in the page) would paint over the sheet.
  return createPortal(
    <BottomSheet open title={tr(lang, SHELL.more)} onClose={onClose}>
      <div className="flex flex-col">
        {COMPARE_ENABLED && (
          <a href="/compare" onClick={onClose} className="shell-mi">
            <Columns2 className="h-[22px] w-[22px] text-accent" aria-hidden="true" />
            {tr(lang, CMP.trayLabel)}
            {compared > 0 && (
              <span className="num ml-auto text-[13px] font-semibold text-muted">
                {tr(lang, SHELL.compareCount).replace('{n}', String(compared)).replace('{of}', String(MAX_ITEMS))}
              </span>
            )}
          </a>
        )}
        <SettingLabel>{tr(lang, UI.language)}</SettingLabel>
        <LangSeg />
        <SettingLabel>{tr(lang, UI.theme)}</SettingLabel>
        <ThemeSeg />
        <SettingLabel>{tr(lang, SHELL.information)}</SettingLabel>
        <ul className="grid grid-cols-2 gap-x-1.5">
          {info.map((l) => (
            <li key={l.key}>
              <a href={l.to} onClick={onClose} className="shell-mi shell-mi--info">
                {tr(lang, l.label)}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </BottomSheet>,
    document.body,
  );
}
