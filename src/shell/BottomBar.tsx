import { Heart, House, LayoutGrid, PcCase, TrendingUp, type LucideIcon } from 'lucide-react';
import { lazy, Suspense, useState, type ReactNode } from 'react';
import { tr, useLang, type Text } from '../lib/i18n';
import { UI } from '../ui/strings';
import { href } from './nav';
import { ListBadgeSlot } from './ListBadge';
import { NAV } from './navLinks';
import { SHELL } from './texts';

const BuildSheet = lazy(() => import('./MoreMenu').then((m) => ({ default: m.BuildSheet })));

export type Tab = 'home' | 'parts' | 'guide' | 'builder' | 'deals' | 'list';

function Item({ icon: Icon, label, href, on, badge }: { icon: LucideIcon; label: Text; href: string; on: boolean; badge?: ReactNode }) {
  const lang = useLang();
  return (
    <a href={href} aria-current={on ? 'page' : undefined} className="shell-tab">
      <span className="relative grid">
        <Icon className="h-[22px] w-[22px] shrink-0" aria-hidden="true" />
        {badge}
      </span>
      <span className="truncate">{tr(lang, label)}</span>
    </a>
  );
}

/**
 * The phone and tablet navigation (< 1024 px; Main .bnav, NavMob variant b): a floating glass bar 8 px from the
 * edges, 64 px tall, five tabs (icon over word); the current one has a light label and an orange icon. A tab whose
 * page is not in this build is left out (navLinks.ts). The list tab carries the "↓N" of price drops.
 * z-20, under the header (z-30) and the sheets (z-50).
 * One bar at the bottom at a time: `hidden` while a flow bar (the builder's summary, the compare tray) is shown.
 */
export function BottomBar({ current, hidden }: { current: Tab | null; hidden: boolean }) {
  const lang = useLang();
  const [build, setBuild] = useState(false);
  if (hidden) return null;
  const deals = NAV.find((n) => n.id === 'deals' && n.enabled);
  const list = NAV.find((n) => n.id === 'list' && n.enabled);
  const building = current === 'guide' || current === 'builder';
  return (
    <>
      {/* The page's room for the bar: 64 + 8 below + 12 above (board: padding-bottom 84px). */}
      <div aria-hidden="true" className="shell-tabs-room no-print" />
      <nav aria-label={tr(lang, UI.mainMenu)} className="shell-tabs no-print">
        <Item icon={House} label={SHELL.tabHome} href={href.home} on={current === 'home'} />
        <Item icon={LayoutGrid} label={SHELL.categories} href={href.parts} on={current === 'parts'} />
        <button type="button" aria-haspopup="dialog" data-on={building || undefined} onClick={() => setBuild(true)} className="shell-tab">
          <span className="relative grid">
            <PcCase className="h-[22px] w-[22px] shrink-0" aria-hidden="true" />
          </span>
          <span className="truncate">{tr(lang, SHELL.tabBuild)}</span>
        </button>
        {deals && <Item icon={TrendingUp} label={SHELL.tabDeals} href={deals.href} on={current === 'deals'} />}
        {list && <Item icon={Heart} label={SHELL.tabList} href={list.href} on={current === 'list'} badge={<ListBadgeSlot />} />}
      </nav>
      {build && (
        <Suspense fallback={null}>
          <BuildSheet onClose={() => setBuild(false)} />
        </Suspense>
      )}
    </>
  );
}
