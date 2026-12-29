// The summary's tier card (V3, rule 2): the chosen card's and CPU's «επίπεδο N σε <ανάλυση>» with a resolution choice.
// The choice is this card's own (never the build's `res`: the checks and the share link stay as they are).
import { useState } from 'react';
import type { GpuListing } from '../../types';
import type { Res } from '../../engine/data/tiers';
import type { BuilderState } from '../../lib/builderState';
import { tr, type Lang } from '../../lib/i18n';
import { resLabel, TIER_SOURCE } from '../../lib/tierText';
import { BUILDER as B } from '../../ui/builderStrings';
// Not lazy: the text paints with the line (CLS 0); TierLabel loads only its «;» explainer on demand.
import { TierLabel } from '../../ui/TierLabel';

const RES: Res[] = ['1080p', '1440p', '4k'];

export default function TierCard({ state, lang }: { state: BuilderState; lang: Lang }) {
  const { gpu, cpu } = state.build;
  const [res, setRes] = useState<Res>(state.prefs.res ?? '1080p');
  // A saved card or CPU still loading keeps its line, so nothing below the card moves when it arrives (CLS 0).
  const wait = (s: 'gpu' | 'cpu') => state.pending.includes(s);
  if (!gpu && !cpu && !wait('gpu') && !wait('cpu')) return null;
  const card = gpu?.cheapest as GpuListing | undefined;
  return (
    <section className="bld-card bld-tier" aria-labelledby="tier-title" data-tier-card>
      <h2 id="tier-title" className="bld-card__head">{tr(lang, B.tierTitle)}</h2>
      <div className="flex">
        <div role="group" aria-label={tr(lang, B.resolution)} className="bld-seg">
          {RES.map((r) => (
            <button key={r} type="button" className="bld-seg__opt tap" aria-pressed={r === res} onClick={() => setRes(r)}>
              {resLabel(r)}
            </button>
          ))}
        </div>
      </div>
      <ul key={res} className="ui-swap flex flex-col gap-2 text-[15px]">
        {!card && wait('gpu') && <li className="ui-skeleton min-h-6" />}
        {!cpu && wait('cpu') && <li className="ui-skeleton min-h-6" />}
        {card && (
          <li className="min-h-6">
            <span className="font-extrabold">{card.chip} {card.vram ? `${card.vram}GB` : ''}: </span>
            <TierLabel kind="gpu" chip={card.chip} res={res} vram={card.vram ?? undefined} />
          </li>
        )}
        {cpu && (
          <li className="min-h-6">
            <span className="font-extrabold">{cpu.cheapest.chip}: </span>
            <TierLabel kind="cpu" chip={cpu.cheapest.chip} res={res} />
          </li>
        )}
      </ul>
      <p className="bld-legend">{tr(lang, TIER_SOURCE)}</p>
    </section>
  );
}
