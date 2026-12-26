// The hero's right column (Main 267–324): the PC, four live part tags and the total for the form's use and budget,
// from auto.json (the builder's automatic builds) and home.json's short key names.
import { useEffect, useState, type MouseEvent } from 'react';
import { ArrowRight, Cpu, HardDrive, MemoryStick } from 'lucide-react';
import { autoFor, closestOver, loadAuto, minimumTotal } from '../../lib/autoPick';
import { formatPrice, formatWhole } from '../../lib/format';
import type { HomeFile } from '../../lib/homeData';
import { tr, useLang } from '../../lib/i18n';
import { encodeShare } from '../../lib/share';
import type { UseKind } from '../../lib/buildStore';
import type { Res } from '../../engine/data/tiers';
import type { AutoFile, BuilderUseKey } from '../../types';
import { HeroStage, type HeroPart } from '../../ui/HeroStage';
import { CATS } from '../nav';
import { S, USE_NAME } from './texts';

const GpuIcon = CATS.gpu.icon;
/** Tag positions inside the 800 px stage: two staggered above the case, two below it, over the card (home.css .pcstage-art). */
const POS = [{ left: 0, top: 0 }, { right: 0, top: 28, animationDelay: '-1.5s' }, { left: 0, top: 626, animationDelay: '-3s' }, { right: 0, top: 644, animationDelay: '-4.5s' }];
const SLOTS = [['cpu', Cpu], ['ram', MemoryStick], ['gpu', GpuIcon], ['storage', HardDrive]] as const;
const BLANK = ' ';

/** Read-only shared builds keep the saved list: a full navigation, so an already visited builder reads the link afresh. */
export const preview = (event: MouseEvent) => {
  const a = (event.target as Element).closest('a');
  if (!a || a.pathname !== '/builder' || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
  event.preventDefault();
  window.location.assign(a.href);
};

export function HomeStage({ use, budget, data, label, onRaise }: { use: BuilderUseKey; budget: number; data: HomeFile | null; label: string; onRaise: (total: number) => void }) {
  const lang = useLang();
  const t = (k: keyof typeof S) => tr(lang, S[k]);
  const [auto, setAuto] = useState<AutoFile | null>(null);
  const builtAt = data?.builtAt;
  useEffect(() => {
    if (builtAt) loadAuto(builtAt).then(setAuto, () => undefined); // no auto.json: the stage keeps its blank tags
  }, [builtAt]);
  const choice = auto ? autoFor(auto, use, budget) : null;
  const build = choice?.kind === 'build' ? choice.build : null;
  const under = choice?.kind === 'under';
  // Under the minimum the stage shows the closest PC and how much over it is; `build` stays null (no builder link).
  const closest = under && auto ? closestOver(auto, use, budget) : null;
  const shown = build ?? closest?.build;
  const names = data?.keyLabels ?? {};
  const parts: HeroPart[] = SLOTS.map(([slot, Icon], i) => {
    const key = shown?.parts[slot];
    const price = shown?.prices[slot];
    const none = shown && slot === 'gpu' && !key;
    return {
      label: t(slot),
      name: none ? t('igpu') : (key && names[key]) || BLANK,
      price: none ? t('included') : price != null ? formatPrice(price, lang) : BLANK,
      // A no-break space keeps the line's room while loading and without a card (no layout shift).
      note: slot !== 'gpu' ? undefined : key ? t('connector') : '\u00a0',
      pos: POS[i],
      icon: <Icon size={22} strokeWidth={1.9} aria-hidden="true" />,
    };
  });
  const diff = build ? Math.round(budget - build.total) : 0;
  const [kind, res] = use.split('-') as [UseKind, Res | undefined];
  const href = build
    ? encodeShare({ parts: Object.fromEntries(Object.entries(build.parts).map(([s, key]) => [s, { key }])), fanQty: build.fanQty, use: kind, res, budget }, Object.fromEntries(Object.entries(build.parts).map(([s, key]) => [s, names[key]])))
    : '#home-budget';
  // While the build loads the pill keeps its room (hidden), so the card does not widen when it arrives.
  const note = under ? (
    closest && <span className="num home-diff home-diff--over">{t('over').replace('{n}', formatPrice(closest.over, lang))}</span>
  ) : (
    <span className={`num home-diff ${diff >= 0 ? 'home-diff--ok' : 'home-diff--over'}`} style={build ? undefined : { visibility: 'hidden' }} aria-hidden={build ? undefined : true}>
      {tr(lang, diff >= 0 ? S.under : S.over).replace('{n}', build ? formatWhole(Math.abs(diff), lang) : '00')}
    </span>
  );
  return (
    <div
      onClick={(e) => {
        preview(e);
        // «Raise the amount»: the link scrolls to the slider, and the slider takes the lowest budget that has a build
        const min = under && auto ? minimumTotal(auto, use) : null;
        if (min != null && (e.target as Element).closest('a')) onRaise(min);
      }}
      data-home-stage={build ? 'build' : under ? 'under' : 'loading'}>
      <HeroStage
        ariaLabel={label}
        parts={parts}
        card={{
          label: under ? (closest ? `${t('closest')} · ${t('exclShip')}` : t('tooLow')) : `${tr(lang, USE_NAME[use as keyof typeof USE_NAME] ?? USE_NAME['gaming-1080p'])} · ${t('exclShip')}`,
          price: shown ? formatPrice(shown.total, lang) : '—',
          note,
          cta: <>{under ? t('raise') : build ? t('parts').replace('{n}', String(Object.keys(build.parts).length)) : t('partsAny')}<ArrowRight size={18} strokeWidth={2.6} aria-hidden="true" /></>,
          href,
        }}
      />
    </div>
  );
}
