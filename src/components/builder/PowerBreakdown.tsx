// The power card (V4 Builder board «Κατανάλωση ρεύματος»): the engine's estimate (rule 14's formula,
// src/engine/rules/power.ts) as one bar against the chosen PSU with a tick at the recommended watts, one sentence, and
// the per-part figures (sum, headroom, card maker's figure) folded under «Λεπτομέρειες». What is unknown is said, never guessed.
import type { PowerEstimate } from '../../engine/rules/power';
import { tr, type Lang } from '../../lib/i18n';
import { BUILDER as B, fill } from '../../ui/builderStrings';

const P = {
  psu: { el: 'Τροφοδοτικό {psu} W · προτείνουμε ≥ {w} W{line}.', en: 'PSU {psu} W · we suggest ≥ {w} W{line}.' },
  noPsu: { el: 'Προτείνουμε τροφοδοτικό ≥ {w} W{line}.', en: 'We suggest a PSU of ≥ {w} W{line}.' },
  room: { el: ' Περισσεύει χώρος για αναβάθμιση.', en: ' There is room left for an upgrade.' },
  short: { el: ' Είναι κάτω από την πρόταση.', en: ' It is below the suggestion.' },
  line: { el: ' (η γραμμή)', en: ' (the line)' },
  details: { el: 'Λεπτομέρειες', en: 'Details' },
};

export default function PowerBreakdown({ power, watts, psu, lang }: { power: PowerEstimate; watts: number | null; psu: number | null; lang: Lang }) {
  const t = (x: { el: string; en: string }) => tr(lang, x);
  const scale = psu ?? (watts != null ? Math.round(watts * 1.25) : null);
  const pct = (v: number) => `${Math.min(100, Math.max(0, (100 * v) / scale!))}%`;
  const row = (label: string, value: string, strong = false) => (
    <li className={strong ? 'font-bold' : ''}>
      <span className={strong ? '' : 'text-muted'}>{label}</span>
      <span className="num">{value}</span>
    </li>
  );
  // «(η γραμμή)» points at the bar's tick: only said when the bar draws one.
  const tick = scale != null && power.totalW != null && watts != null;
  const line = tick ? t(P.line) : '';
  return (
    <section aria-labelledby="power-title" className="bld-card bld-power" data-power>
      <h2 id="power-title" className="bld-card__head">
        <span>{t(B.powerDraw)}</span>
        {power.totalW != null && <span className="num">~{power.totalW} W</span>}
      </h2>
      {scale != null && power.totalW != null && (
        <div className="bld-power__bar" aria-hidden="true">
          <span className="bld-power__fill" style={{ width: pct(power.totalW) }} />
          {watts != null && <span className="bld-power__tick" style={{ left: pct(watts) }} />}
        </div>
      )}
      {watts != null && (
        <p className="bld-card__text">
          {psu != null ? fill(t(P.psu), { psu, w: watts, line }) : fill(t(P.noPsu), { w: watts, line })}
          {psu != null && (psu < watts ? t(P.short) : psu >= watts + 100 ? t(P.room) : '')}
        </p>
      )}
      {/* The same three figures the compatibility check names: the draw, the whole-build estimate, what the maker asks. */}
      {power.totalW != null && (power.formulaW != null || power.makerW != null) && (
        <p className="bld-card__text">
          {[[B.powerSum, power.totalW], [B.headroom, power.formulaW], [B.makerPsu, power.makerW]]
            .filter(([, w]) => w != null)
            .map(([l, w]) => `${t(l as { el: string; en: string })}: ${w} W`)
            .join(' · ')}
        </p>
      )}
      {power.totalW == null && power.missing.length > 0 && (
        <p className="bld-card__text">{fill(t(B.powerMissing), { what: power.missing.map((m) => t(m)).join(', ') })}</p>
      )}
      {power.parts.length > 0 && (
        <details className="bld-power__more">
          <summary className="tap">{t(P.details)}</summary>
          <ul>
            {power.parts.map((p) => (
              <li key={p.key}>
                <span className="min-w-0 text-muted">{t(p.label)}</span>
                <span className="num">{p.watts} W</span>
              </li>
            ))}
            {power.totalW != null && row(t(B.powerSum), `${power.totalW} W`)}
            {power.formulaW != null && row(t(B.headroom), `${power.formulaW} W`)}
            {power.formulaW != null && <li className="text-muted">{t(B.headroomHow)}</li>}
            {power.makerW != null && row(t(B.makerPsu), `${power.makerW} W`)}
            {watts != null && row(t(B.recommendedPsu), `≥ ${watts} W`, true)}
          </ul>
        </details>
      )}
    </section>
  );
}

/**
 * The power card while a build's parts or the checks load: its title, the bar's room and the sentence's two lines, so
 * the cards under it don't move when the estimate arrives (CLS).
 */
export function PowerSkeleton({ rows, lang }: { rows: number; lang: Lang }) {
  return (
    <section aria-labelledby="power-title" aria-busy="true" className="bld-card bld-power">
      <h2 id="power-title" className="bld-card__head">{tr(lang, B.powerDraw)}</h2>
      <div className="bld-power__bar" aria-hidden="true" />
      {Array.from({ length: rows }, (_, i) => <span key={i} className="ui-skeleton block h-4 w-full" aria-hidden="true" />)}
    </section>
  );
}
