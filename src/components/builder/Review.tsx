// One Review for both modes (step 5 task 13; V4 Builder board «Έλεγχος συμβατότητας»): the checks as one flat list
// (problems first, then warnings, unverified checks and notes, then the checks that passed), each row tinted by its
// state with the parts it is about, its label and the engine's own sentence (+ its fix); the "not checked yet" line
// (M1), the BIOS note (rule 13) and the legend. Then every line with photo, the product name and the variant used,
// price, shop (a 44 px link, #25) and label naming the other part (#19); a chosen shop offer that is loading or gone
// says so and the line shows the price used (Review Focus 5); missing lines open their step; the total = the sum of
// the shown prices, with the prices' date; parts no longer sold are named (finding #22). Outside the part list
// (guided mode's last step) also the power estimate, Copy list and the share link.

import { ExternalLink } from 'lucide-react';
import type { Category, PsuListing } from '../../types';
import type { Finding } from '../../engine';
import { CATEGORIES } from '../../lib/categories';
import { formatPrice } from '../../lib/format';
import { SLOTS, type Slot } from '../../lib/builderData';
import type { Line } from '../../lib/buildStore';
import { connectorUnconfirmed, countsText, isAdvice, missingPart, notCheckedYet, optionalSlot, partsLoading, shownFindings } from '../../lib/builderEngine';
import { retryOrReload } from '../../lib/builderIndex';
import { LABEL_TEXT, labelOfFinding, ratingOf, type Label } from '../../lib/fitLabel';
import { lineNotice, lineTitle, ownTitle, shopName } from '../../lib/copyList';
import { psuPowerText, realWatts } from '../../lib/psuPower';
import type { BuilderState } from '../../lib/builderState';
import { STEP_NAME, STEP_SHORT } from '../../lib/wizard';
import { plural, T, tr, type Forms, type Lang, type Text } from '../../lib/i18n';
import { UI } from '../../ui/strings';
import ProductPhoto from '../ProductPhoto';
import SourceBadge from '../SourceBadge';
import { FitBadge, partImage } from './parts';
import PowerBreakdown from './PowerBreakdown';
import CopyList from './CopyList';
import { BUILDER as B, fill } from '../../ui/builderStrings';

const LINES: Line[] = SLOTS.flatMap((s): Line[] => (s === 'storage' ? ['storage', 'storage2'] : [s]));
const slotOf = (l: Line): Slot => (l === 'storage2' ? 'storage' : l);

const CHECK_FORMS: Forms = { el: ['έλεγχος', 'έλεγχοι'], en: ['check', 'checks'] };
const R = {
  missing: { el: 'Λείπει', en: 'Missing' },
  advice: { el: 'Συμβουλή', en: 'Advice' },
  legend: {
    el: '«Πιθανότατα ταιριάζει»: εκτίμηση με περιθώριο ασφαλείας. «Χωρίς επιβεβαίωση»: δεν βρήκαμε τη μέτρηση. Κρύβουμε ένα κομμάτι μόνο όταν σίγουρα δεν ταιριάζει.',
    en: '"Likely fits": an estimate with a safety margin. "Fit not verified": we could not find the measurement. We hide a part only when it surely does not fit.',
  },
  buyList: { el: 'Τι αγοράζεις', en: 'What you buy' },
  passed: { el: '{n} χωρίς πρόβλημα', en: '{n} with no problem' },
} satisfies Record<string, Text>;

/** A row's look: the part label's colours, or a neutral note for advice and one-part information. */
type Tone = Label | 'info';
const GLYPH: Record<Tone, string> = { fits: '✓', likely: '≈', unverified: '?', check: '!', no: '✕', info: 'i' };

export default function Review({ state, lang, onGo, compact = false, titleId }: { state: BuilderState; lang: Lang; onGo: (s: Slot) => void; compact?: boolean; titleId?: string }) {
  const t = (x: Text) => tr(lang, x);
  const { builtAt } = state;
  const findings = state.findings ?? [];
  // Extra shop data follows the first screen, or a user's interaction (owned by useBuilderState).
  const date = builtAt ? new Date(builtAt).toLocaleDateString(lang === 'el' ? 'el-GR' : 'en-GB') : null;
  const name = (l: Line) => t(l === 'storage2' ? B.storage2 : STEP_NAME[l]);

  // Messages: rule 13 has its own BIOS line; advice (rules 26–30) is a note whatever its level. The passes between
  // two parts close the list (the board's «Ταιριάζει» rows), once per sentence.
  const shownAll = shownFindings(findings);
  const notes = shownAll.length;
  const seen = new Set(shownAll.map((f) => f.message.en));
  const passes = findings.filter((f) => f.status === 'pass' && f.parts.length > 1 && !isAdvice(f) && !seen.has(f.message.en) && !!seen.add(f.message.en));
  const rows = shownAll.filter((f) => f.rule !== 13);
  const notChecked = notCheckedYet(findings);
  const bios = findings.find((f) => f.rule === 13);
  // A part still to choose is information, never a red row (D8).
  const tone = (f: Finding): Tone => (isAdvice(f) || missingPart(f) ? 'info' : f.parts.length < 2 ? (f.status === 'error' ? 'no' : 'info') : labelOfFinding(f));
  const about = (f: Finding) => {
    const miss = missingPart(f);
    if (miss) return t(STEP_SHORT[miss]);
    const slots = [...new Set(f.parts.map((k) => state.parts.find((p) => p.key === k)?.category).filter(Boolean))] as Slot[];
    return isAdvice(f) || !slots.length ? t(R.advice) : slots.map((s) => t(STEP_SHORT[s])).join(' + ');
  };
  // The old Errors / Warnings / Notes split, kept as data for the phase-4 gate (scripts/phase4/drive.mjs).
  const group = (f: Finding) => (isAdvice(f) || missingPart(f) || (f.status !== 'error' && f.status !== 'warning') ? 'notes' : `${f.status}s`);
  const ready = state.findings && state.resolvedLines.length > 0;
  // Saved parts not in the sum yet: while any can still arrive the total says it is loading, after a failure it is partial.
  const unloaded: Slot[] = [...state.pending, ...(state.pendingStorage2 ? (['storage'] as const) : [])];
  const loading = partsLoading(state);
  const partial = unloaded.length > 0;

  return (
    <div className="bld-review">
      {titleId && (
        <div className="bld-sec-head">
          <h2 id={titleId}>{t(B.checksTitle)}</h2>
          {ready && <span>{plural(lang, rows.length + passes.length + (bios ? 1 : 0), CHECK_FORMS)}{notes > 0 && ` · ${countsText(lang, shownAll)}`}</span>}
        </div>
      )}
      {state.gone.length > 0 && (
        <ul className="bld-alert flex-col items-start" data-gone>
          {state.gone.map((g) => (
            <li key={g.line}>{fill(t(B.gone), { name: g.name ?? g.key, step: name(g.line) })}</li>
          ))}
        </ul>
      )}

      {ready && (
        <div className="flex flex-col gap-2" data-messages>
          {/* The same count as the summary's badge (rule 13's BIOS line included). */}
          {notes === 0 ? (!notChecked && <p className="text-sm text-muted">{t(B.allFit)}</p>) : <p className="sr-only" data-note-count>{countsText(lang, shownAll)}</p>}
          <ul className="bld-checks">
            {rows.map((f, i) => {
              const k = tone(f);
              return (
                <li key={i} className="bld-check" data-tone={k} data-rule={f.rule} data-status={f.status} data-group={group(f)}>
                  <span className="bld-check__dot" aria-hidden="true">{GLYPH[k]}</span>
                  <div className="min-w-0">
                    <p className="bld-check__title">
                      <span>{about(f)}</span>
                      {missingPart(f) ? <span className="bld-check__label">{t(R.missing)}</span> : k !== 'info' && <span className="bld-check__label">{t(LABEL_TEXT[k])}</span>}
                    </p>
                    <p className="bld-check__text">
                      {t(f.message)}
                      {f.fix && <span className="text-muted"> {t(f.fix)}</span>}
                    </p>
                  </div>
                </li>
              );
            })}
            {bios && (
              <li className="bld-check" data-tone="info" data-bios>
                <span className="bld-check__dot" aria-hidden="true">i</span>
                <div className="min-w-0">
                  <p className="bld-check__title"><span>{t(B.bios)}</span></p>
                  <p className="bld-check__text">{t(bios.message)}{bios.fix && <span className="text-muted"> {t(bios.fix)}</span>}</p>
                </div>
              </li>
            )}
            {notChecked && (
              <li className="bld-check" data-tone="unverified" data-not-checked>
                <span className="bld-check__dot" aria-hidden="true">?</span>
                <p className="bld-check__text self-center">{t(notChecked)}</p>
              </li>
            )}
          </ul>
          {/* The passes (the board's green rows) folded under one line: the notes above are what needs reading. */}
          {passes.length > 0 && (
            <details className="bld-passes">
              <summary className="tap"><span className="bld-check__dot" aria-hidden="true">✓</span>{fill(t(R.passed), { n: plural(lang, passes.length, CHECK_FORMS) })}</summary>
              <ul className="bld-checks">
                {passes.map((f, i) => (
                  <li key={i} className="bld-check" data-tone={tone(f)} data-rule={f.rule} data-status={f.status}>
                    <span className="bld-check__dot" aria-hidden="true">{GLYPH[tone(f)]}</span>
                    <div className="min-w-0">
                      <p className="bld-check__title"><span>{about(f)}</span><span className="bld-check__label">{t(LABEL_TEXT[tone(f) as Label])}</span></p>
                      <p className="bld-check__text">{t(f.message)}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </details>
          )}
          <p className="bld-legend">{t(R.legend)}</p>
        </div>
      )}

      <h3 className="bld-review__sub">{t(R.buyList)}</h3>
      <ul className="bld-lines">
        {LINES.map((line) => {
          const slot = slotOf(line);
          const r = state.resolvedLines.find((x) => x.line === line);
          // A saved part whose step file is still on its way (or failed) is not missing.
          const waiting = !r && (line === 'storage2' ? state.pendingStorage2 : state.pending.includes(slot));
          // The second drive is listed only when there is one.
          if (line === 'storage2' && !r && !waiting) return null;
          const Icon = CATEGORIES[slot as Category].icon;
          const opt = optionalSlot(slot, state.optFindings);
          const variant = r && (!r.requestedOffer || r.status === 'chosen') && ownTitle(r.offer.title);
          const notice = r && lineNotice(r);
          return (
            <li key={line} className="bld-line" data-review-line={line}>
              {r ? (
                <ProductPhoto image={partImage(r.model)} size="sm" icon={Icon} alt="" />
              ) : (
                <span className="bld-slot-icon" data-empty="" aria-hidden="true"><Icon className="h-4 w-4" /></span>
              )}
              <div className="min-w-[9rem] flex-1">
                <div className="text-xs text-muted">{name(line)}</div>
                {r ? (
                  <>
                    <div className="font-bold [overflow-wrap:anywhere]" data-name>
                      {r.quantity > 1 && <span className="font-normal text-muted">{r.quantity} × </span>}
                      {/* A PSU: maker + model and the picker card's specs, as in the part list and Copy list. */}
                      {r.line === 'psu' ? lineTitle(r, lang) : r.model.chip}
                    </div>
                    {variant && variant.toLowerCase() !== r.model.chip.toLowerCase() && (
                      <div className="text-xs text-muted [overflow-wrap:anywhere]" data-variant>
                        {variant}
                      </div>
                    )}
                    {r.line === 'psu' && <div className="text-xs text-muted" data-psu-power>{t(psuPowerText(r.model.key, r.model.cheapest as PsuListing))}</div>}
                    {!compact && (
                      <div className="mt-1 min-h-6">
                        <FitBadge rating={ratingOf(findings, line === 'storage2' ? `${r.model.key}#2` : r.model.key, state.parts)} lang={lang} />
                      </div>
                    )}
                    {notice && (
                      <p className="mt-1 text-xs font-bold text-warn" data-offer-notice={r.status}>
                        {t(notice)}
                        {r.status === 'failed' && (
                          <button type="button" onClick={() => void state.loadOffers(line, r.model).catch(() => {})} className="tap ml-2 font-bold text-accent hover:underline">
                            {t(UI.retry)}
                          </button>
                        )}
                      </p>
                    )}
                  </>
                ) : waiting ? (
                  state.slotFailed(slot) ? (
                    <button type="button" onClick={() => retryOrReload(() => state.wantSlot(slot))} className="tap text-sm font-bold text-accent hover:underline">
                      {t(UI.retry)}
                    </button>
                  ) : <div className="text-sm text-muted" role="status">{t(T.loading)}</div>
                ) : (
                  <button type="button" onClick={() => onGo(slot)} className="tap text-sm font-bold text-accent hover:underline">
                    {opt.optional ? '—' : t(B.missing)} · {t(B.choose)}
                  </button>
                )}
              </div>
              {r && (!r.requestedOffer || r.status === 'chosen') ? (
                <a
                  href={r.offer.url || undefined}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${formatPrice(r.total, lang)} · ${shopName(r)}`}
                  className="tap flex items-center gap-2 whitespace-nowrap"
                  data-price={r.total}
                >
                  <span className="num font-extrabold text-fg">{formatPrice(r.total, lang)}</span>
                  <SourceBadge source={r.offer.source} />
                  <ExternalLink className="h-3.5 w-3.5 text-faint" aria-hidden="true" />
                </a>
              ) : r ? (
                <span data-price="0" className="sr-only">0</span>
              ) : null}
            </li>
          );
        })}
      </ul>
      <div className="bld-review__total">
        <span className="text-sm text-muted">
          {t(B.total)}
          <span className="text-faint"> · {date ? `${t(B.pricesOf)} ${date} · ` : ''}{t(B.noShipping)}</span>
        </span>
        <span className="disp num ui-grad-text text-3xl" data-review-total={state.resolvedTotal}>
          {loading ? t(T.loading) : `${formatPrice(state.resolvedTotal, lang)}${partial ? ' + …' : ''}`}
        </span>
      </div>
      {connectorUnconfirmed(partial ? null : state.findings, (['gpu', 'psu'] as const).every((s) => !!state.build[s] || state.pending.includes(s))) && (
        <p className="text-sm text-muted" data-total-unconfirmed>{t(UI.unconfirmedTotal)}</p>
      )}
      {!compact && state.power && state.parts.length > 0 && <PowerBreakdown power={state.power} watts={state.psuWatts} psu={realWatts(state.build.psu?.cheapest)} lang={lang} />}
      {!compact && <CopyList state={state} lang={lang} date={date} />}
    </div>
  );
}
