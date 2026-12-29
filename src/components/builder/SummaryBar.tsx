// The builder's summary bar: total (fans × their quantity, the second drive; parts whose price hasn't loaded are named,
// never counted as 0) with "+ shipping", "N of 8 parts", the verdict badge (V3: "N notes" linking to the compatibility
// check, «Ταιριάζουν» only when there is no note at all), budget bar, recommended PSU, what is missing (and in guided
// mode the notes and the chosen parts). Wide screens: a sticky card beside the steps. Phones and tablets (< lg): a bar fixed
// to the bottom of the screen with the total (and Back / Next in guided mode); the details open from it.

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AlertTriangle, Check, ChevronUp, Info } from 'lucide-react';
import { formatPrice } from '../../lib/data';
import { formatWhole } from '../../lib/format';
import { STEP_SHORT } from '../../lib/wizard';
import { SLOTS, type Slot } from '../../lib/builderData';
import { ENGINE_TEXT, MISSING, buildVerdict, connectorUnconfirmed, countsText, isAdvice, isProblem, missingPart, missingSlots, notCheckedYet, partsLoading, shownFindings } from '../../lib/builderEngine';
import type { AnyModel, BuilderState } from '../../lib/builderState';
import { cpuWattsText } from '../../engine/data/cpuPower';
import { UI } from '../../ui/strings';
import { T, plural, tr, useLang, type Forms, type Text } from '../../lib/i18n';
import { BUILDER as B, fill } from '../../ui/builderStrings';
import { SOURCES } from '../../lib/sources';
import { lineNotice } from '../../lib/copyList';
import { useFlowBar } from '../../shell/flowBar';

const S = {
  total: { el: 'Σύνολο', en: 'Total' },
  psuNeeded: { el: 'Προτεινόμενο τροφοδοτικό', en: 'Recommended PSU' },
  clear: { el: 'Καθαρισμός', en: 'Clear build' },
  summary: { el: 'Το build σου', en: 'Your build' },
  details: { el: 'Λεπτομέρειες', en: 'Details' },
  budget: { el: 'Budget', en: 'Budget' },
  missing: { el: 'Λείπουν', en: 'Missing' },
  noShip: { el: 'Χωρίς μεταφορικά.', en: 'Shipping not included.' },
  shared: {
    el: 'Βλέπεις ένα build από σύνδεσμο. Το δικό σου μένει όπως ήταν μέχρι να αλλάξεις κάτι εδώ.',
    en: 'You are viewing a build from a link. Your own build stays as it was until you change something here.',
  },
} satisfies Record<string, Text>;

/** The mobile bar's count, with the right singular/plural form (UX-47). */
const N = {
  parts: { el: ['εξάρτημα', 'εξαρτήματα'], en: ['part', 'parts'] },
} satisfies Record<string, Forms>;

interface Props {
  state: BuilderState;
  /** Guided mode: the chosen parts, each a button to its step. */
  onSlot?: (slot: Slot) => void;
  /** Guided mode on phones: Back / Next beside the total in the bottom bar. */
  back?: ReactNode;
  next?: ReactNode;
}

export default function Summary({ state, onSlot, back, next }: Props) {
  const lang = useLang();
  const t = (x: Text) => tr(lang, x);
  const [open, setOpen] = useState(false);
  useFlowBar('summary');
  const summary = useRef<HTMLElement>(null);
  useEffect(() => {
    const node = summary.current;
    const root = node?.closest<HTMLElement>('.builder-workbench');
    if (!node || !root) return;
    const resize = () => root.style.setProperty('--builder-summary-height', `${node.getBoundingClientRect().height}px`);
    const observer = new ResizeObserver(resize);
    observer.observe(node);
    resize();
    return () => { observer.disconnect(); root.style.removeProperty('--builder-summary-height'); };
  }, []);
  const { build, prefs, shared } = state;

  const chosen = [...SLOTS.filter((s) => build[s]).map((s) => build[s] as AnyModel), ...(state.storage2 ? [state.storage2] : [])];
  const total = state.resolvedTotal;
  // Saved parts whose step file hasn't arrived or failed (Review Focus 3): named, not counted as 0.
  const waiting = [...state.pending.map((s) => t(STEP_SHORT[s])), ...(state.pendingStorage2 ? [t(B.storage2)] : [])];
  const notLoaded = waiting.length > 0 && fill(t(B.notLoaded), { parts: waiting.join(', ') });
  const checking = waiting.length > 0 || (state.findings === null && !state.engineFailed);
  // Fits, warnings and the recommended PSU come from the v2 engine (step 5 task 9); none while its chunk loads.
  const findings = state.findings ?? [];
  const watts = state.psuWatts;
  const cpuPower = build.cpu ? cpuWattsText(build.cpu.cheapest.chip, build.cpu.cheapest.tdp) : null;
  // A saved part whose file is loading or failed is named as not loaded (below), not as missing.
  const missing = missingSlots(build, state.optFindings).filter((s) => !state.pending.includes(s));
  const shownNotes = shownFindings(findings);
  const notChecked = notCheckedYet(findings);
  const left = prefs.budget != null ? prefs.budget - total : null;
  // Over budget counts as a problem too (the phone's count is all a closed bar shows).
  const errors = missing.length + findings.filter(isProblem).length + (left != null && left < 0 ? 1 : 0);
  const core = SLOTS.filter((s) => s !== 'fan');
  const sources = [...new Set(state.resolvedLines.filter((r) => r.displayModel).map((r) => SOURCES[r.offer.source].label))];

  // The verdict badge (buildVerdict): «N σημειώσεις» once the checks answered; «Ταιριάζουν» only for a whole build
  // (C8) with no note and no "not checked yet" line; nothing while checking, while a saved part is gone, or for an
  // unfinished build with no note (then "N of 8 parts" and "Missing: …" say where it stands).
  const notesText = countsText(lang, shownNotes);
  const v = checking || state.gone.length > 0 ? null : buildVerdict(state.findings, missing);
  const verdict = chosen.length === 0 && waiting.length === 0 ? (
    <span className="ui-badge ui-badge--neutral" data-builder-verdict>{t(B.verdictEmpty)}</span>
  ) : !v ? null : v.kind === 'notes' ? (
    onSlot ? (
      <span className="ui-badge ui-badge--warning" data-builder-verdict>{notesText}</span>
    ) : (
      // An in-page anchor (the router leaves it to the browser); on phones it also folds the bar's details away.
      <a href="#builder-checks" onClick={() => setOpen(false)} className="tap ui-badge ui-badge--warning hover:underline" data-builder-verdict>{notesText}</a>
    )
  ) : (
    <span className="ui-badge ui-badge--success" data-builder-verdict><Check aria-hidden="true" />{t(B.verdictFit)}</span>
  );

  // What is missing (neutral), and the checks' own state while they load or when they failed.
  // On desktop, while the overlay covers the summary (`checking`), a lone "Checking…" takes no room: it goes when the
  // checks answer, and the box it sizes must not shrink then (CLS).
  const statusLine = (missing.length > 0 || state.findings === null) && (
    <div className={`flex items-start gap-2 text-sm text-muted ${checking && missing.length === 0 ? 'min-[961px]:hidden' : ''}`}>
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-faint" />
      <span>
        {missing.length > 0 && <>{t(S.missing)}: {missing.map((s) => t(STEP_SHORT[s])).join(', ')}{state.findings === null && ' · '}</>}
        {state.findings === null && t(state.engineFailed ? ENGINE_TEXT.unavailable : ENGINE_TEXT.checking)}
      </span>
    </div>
  );

  return (
    <aside ref={summary} data-builder-summary className="builder-summary bld-total fixed z-30 flex flex-col gap-3 min-[961px]:sticky min-[961px]:top-24 min-[961px]:z-auto">
      {/* Keep the desktop summary still while restored parts/checks arrive. Intermediate
          missing/fit findings are not a verdict on the whole saved build. Clear stays usable. */}
      {checking && (
        <div className="hidden min-[961px]:absolute min-[961px]:inset-x-4 min-[961px]:top-4 min-[961px]:flex min-[961px]:flex-col min-[961px]:gap-3" role="status" aria-label={t(T.loading)}>
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold">{t(S.summary)}</span>
            <button type="button" onClick={state.clear} className="tap text-sm text-muted hover:text-fg">{t(S.clear)}</button>
          </div>
          <div className="min-h-28 text-sm text-muted" data-not-loaded={notLoaded ? true : undefined}>{notLoaded || t(T.loading)}</div>
          <div className="ui-skeleton h-8 w-40" />
          <div className="ui-skeleton h-5 w-full" />
        </div>
      )}
      <div className="flex items-center gap-2 min-[961px]:hidden">
        {back}
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          className="tap flex min-w-0 flex-1 items-center gap-2 text-left"
        >
          <span className="flex min-w-0 flex-col">
            <span className="truncate text-xs text-muted">
              {t(S.total)}{!(checking && chosen.length === 0) && ` · ${plural(lang, core.filter((s) => build[s]).length, N.parts)}`}
            </span>
            <span className="disp num ui-grad-text text-2xl max-[379px]:text-xl">
              {/* Nothing has arrived yet: not €0.00 (D7). */}
              {total === 0 && partsLoading(state) ? t(T.loading) : `${formatPrice(total, lang)}${notLoaded ? ' + …' : ''}`}
            </span>
          </span>
          <span className="ml-auto flex shrink-0 items-center gap-1 text-sm text-muted">
              <span className={`flex min-w-9 items-center gap-1 text-fg ${errors > 0 ? '' : 'invisible'}`} aria-hidden={errors === 0}>
                <AlertTriangle className="h-4 w-4 text-warn" /> {errors}
              </span>
            <span className={next ? 'sr-only' : undefined}>{t(S.details)}</span>
            <ChevronUp className={`h-4 w-4 transition-transform duration-[var(--motion-base)] ${open ? '' : 'rotate-180'}`} />
          </span>
        </button>
        {next}
      </div>
      <div
        className={`${open ? 'flex' : 'hidden'} ${checking ? 'min-[961px]:invisible' : ''} max-h-[60vh] flex-col gap-3 overflow-y-auto border-t border-line pt-3 min-[961px]:flex min-[961px]:max-h-none min-[961px]:overflow-visible min-[961px]:border-0 min-[961px]:pt-0`}
      >
        <div className="flex min-h-11 flex-wrap items-center justify-between gap-2">
          <span className="bld-total__label">{t(B.pcTotal)}</span>
          {verdict}
        </div>
        {shared && <div className="notice-warn p-2.5 text-xs">{t(S.shared)}</div>}
        <div className="flex flex-col gap-1.5">
          <div className="hidden flex-col gap-1.5 min-[961px]:flex">
            <span key={total} className="disp num ui-grad-text bld-total__sum">{formatPrice(total, lang)}</span>
            <span className="text-sm text-fg-soft">
              {fill(t(B.partsOf), { n: core.filter((s) => build[s]).length, all: core.length })}
              {build.fan && t(B.plusFans)}
            </span>
          </div>
          {/* On desktop the overlay says it (notLoaded implies `checking`); here it would only size the box. */}
          {notLoaded && (
            <div className="text-sm font-medium text-warn min-[961px]:hidden" data-not-loaded>
              {notLoaded}
            </div>
          )}
          <div className="text-sm text-muted min-[961px]:hidden">
            {fill(t(B.partsOf), { n: core.filter((s) => build[s]).length, all: core.length })}
            {build.fan && t(B.plusFans)}
          </div>
          <div className="text-[13px] text-fg-soft">
            {chosen.length === 0 ? t(B.addParts) : <>{sources.length > 0 && `${fill(t(B.fromSources), { sources: sources.join(', ') })} `}{t(S.noShip)}</>}
          </div>
          {connectorUnconfirmed(checking ? null : state.findings, (['gpu', 'psu'] as const).every((s) => !!build[s] || state.pending.includes(s))) && (
            <div className="text-[13px] text-fg-soft" data-total-unconfirmed>{t(UI.unconfirmedTotal)}</div>
          )}
        </div>
        {left != null && prefs.budget != null && (
          <div className="text-sm">
            <div className="flex justify-between gap-2">
              <span className="text-muted">
                {t(S.budget)} {formatWhole(prefs.budget, lang)}
              </span>
              <span className={left < 0 ? 'font-semibold text-up' : 'text-muted'}>
                {fill(t(left < 0 ? B.over : B.left), { x: formatPrice(Math.abs(left), lang) })}
              </span>
            </div>
            <div className="bld-meter mt-1.5" aria-hidden="true">
              <div
                className={`bld-meter__fill ${left < 0 ? 'bld-meter__fill--over' : ''}`}
                style={{ width: `${Math.min(100, (100 * total) / prefs.budget)}%` }}
              />
            </div>
          </div>
        )}
        {/* Two lines (PSU, TDP), both kept while the checks load, so the box keeps its height when they arrive. */}
        {(watts != null || cpuPower || checking) && (
          <div className="flex flex-col text-sm">
            {watts != null ? (
              <span>
                <span className="text-muted">{t(S.psuNeeded)}: </span>
                <span className="font-semibold">≥ {watts} W</span>
              </span>
            ) : checking && <span className="text-muted">{t(S.psuNeeded)}: …</span>}
            {cpuPower ? <span className="text-muted">CPU {cpuPower}</span> : checking && <span aria-hidden="true">&nbsp;</span>}
          </div>
        )}
        {statusLine}
        {(chosen.length > 0 || waiting.length > 0) && (
          <button type="button" onClick={state.clear} className="tap self-start text-sm text-muted hover:text-fg hover:underline">
            {t(S.clear)}
          </button>
        )}
        {onSlot && (
          <ul className="flex flex-col border-t border-line pt-2 text-sm">
            {SLOTS.map((s) => {
              const m = build[s] as AnyModel | undefined;
              const resolved = state.resolvedLines.find((r) => r.line === s);
              const notice = resolved && lineNotice(resolved);
              return (
                <li key={s}>
                  <button
                    type="button"
                    onClick={() => onSlot(s)}
                    className="tap flex w-full items-baseline gap-2 rounded py-1 text-left hover:text-fg"
                  >
                    <span className="w-24 shrink-0 truncate text-xs text-muted">{t(STEP_SHORT[s])}</span>
                    <span className={`line-clamp-2 min-w-0 flex-1 [overflow-wrap:anywhere] ${m ? 'font-medium' : 'text-faint'}`}>
                      {resolved?.displayModel?.chip ?? (m ? m.chip : '—')}
                    </span>
                    {resolved?.displayModel && <span className="shrink-0 tabular-nums text-muted">{formatPrice(resolved.total, lang)}</span>}
                  </button>
                  {notice && <p className="text-xs text-muted" data-offer-notice={resolved?.status}>{t(notice)}</p>}
                </li>
              );
            })}
          </ul>
        )}
        {/* Guided mode lists the notes here; the part list has the compatibility check under it (the badge links there). */}
        {onSlot && <ul className="flex flex-col gap-2 border-t border-line pt-3 text-sm">
          {/* A saved or shared part the data no longer has: named, never dropped silently (finding #22). */}
          {state.gone.map((g) => (
            <li key={`gone-${g.line}`} className="flex gap-2 text-fg" data-gone-part={g.line}>
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warn" />
              <span>{fill(t(B.gone), { name: g.name ?? g.key, step: t(g.line === 'storage2' ? B.storage2 : STEP_SHORT[g.line]) })}</span>
            </li>
          ))}
          {missing.map((s) => (
            <li key={s} className="flex gap-2 text-fg">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-faint" />
              <span>{t(MISSING[s])}</span>
            </li>
          ))}
          {shownNotes.map((f, i) => {
            // Rules 26–30 are advice: information whatever their level.
            const serious = (f.status === 'error' || f.status === 'warning') && !isAdvice(f) && !missingPart(f);
            return (
              <li key={i} className={`flex gap-2 ${serious ? 'text-fg' : 'text-muted'}`}>
                {serious ? <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warn" /> : <Info className="mt-0.5 h-4 w-4 shrink-0 text-faint" />}
                <span>
                  {t(f.message)}
                  {f.fix && <> {t(f.fix)}</>}
                </span>
              </li>
            );
          })}
          {notChecked && (
            <li className="flex gap-2 text-muted">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-faint" />
              <span>{t(notChecked)}</span>
            </li>
          )}
        </ul>}
      </div>
    </aside>
  );
}
