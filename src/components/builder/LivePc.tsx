// The part-list view's live PC: the home hero's drawing, dim while the list is empty and gaining colour with every part
// chosen, with one tile per part that lights up (and pops) when its line is filled. Decorative: the summary says the same in words.

import { CATEGORIES } from '../../lib/categories';
import { SLOTS } from '../../lib/builderData';
import { type BuilderState } from '../../lib/builderState';
import { tr, useLang } from '../../lib/i18n';
import { STEP_NAME } from '../../lib/wizard';
import type { Category } from '../../types';
import { HeroPc } from '../../ui/art';

const CORE = SLOTS.filter((s) => s !== 'fan');

export default function LivePc({ state }: { state: BuilderState }) {
  const lang = useLang();
  const { build } = state;
  const fill = CORE.filter((s) => build[s]).length / CORE.length;
  return (
    <div className="bld-live" aria-hidden="true" data-complete={fill === 1 ? '' : undefined} style={{ ['--fill' as string]: fill }}>
      <div className="bld-live__stage">
        <span className="ui-blob ui-blob--p bld-live__glow" />
        <div className="bld-live__pc"><HeroPc /></div>
      </div>
      <div className="bld-live__slots">
        {SLOTS.map((s) => {
          const Icon = CATEGORIES[s as Category].icon;
          return (
            <span key={`${s}${build[s] ? 'on' : ''}`} className="bld-live__slot" data-on={build[s] ? '' : undefined} title={tr(lang, STEP_NAME[s])}>
              <Icon className="h-4 w-4" />
            </span>
          );
        })}
      </div>
    </div>
  );
}
