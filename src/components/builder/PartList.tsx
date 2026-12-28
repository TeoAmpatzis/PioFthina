// The builder's part list (step 5 task 11, the Quick list base): one line per part in the order of SLOTS, the second
// drive after the first, the fans with their quantity last; each line with photo, name, specs, price, shop and label,
// and the step picker shared with the guided walk (task 12) in a sheet. A saved part whose step file failed shows a retry.

import { useEffect, useState } from 'react';
import { ArrowLeftRight, ExternalLink, Plus, RotateCw, X } from 'lucide-react';
import type { Category, PsuListing, StorageListing } from '../../types';
import { CATEGORIES } from '../../lib/categories';
import { formatPrice } from '../../lib/data';
import { SLOTS, type Slot } from '../../lib/builderData';
import { optionalSlot } from '../../lib/builderEngine';
import { type AnyModel, type BuilderState } from '../../lib/builderState';
import { ratingOf } from '../../lib/fitLabel';
import { T, tr, useLang, type Text } from '../../lib/i18n';
import { STEP_NAME } from '../../lib/wizard';
import { SOURCES } from '../../lib/sources';
import ProductPhoto from '../ProductPhoto';
import { FitBadge, ShipNote, partImage, specLine } from './parts';
import FanPlanPanel, { FanQty } from './FanPlanPanel';
import Picker from './Picker';
import ShopChoice from './ShopChoice';
import { BottomSheet } from '../../ui/overlays';
import { CategoryArt, type ArtCategory } from '../../ui/art';
import { DataState } from '../../ui/DataState';
import { UI } from '../../ui/strings';
import { BUILDER as B } from '../../ui/builderStrings';
import { retryOrReload } from '../../lib/builderIndex';
import { lineNotice, lineTitle } from '../../lib/copyList';
import { psuPowerText } from '../../lib/psuPower';

/** A line of the list: a slot, or the second drive (chosen from the storage step's parts). */
type Line = Slot | 'storage2';
const LINES: Line[] = SLOTS.flatMap((s): Line[] => (s === 'storage' ? ['storage', 'storage2'] : [s]));
const slotOf = (l: Line): Slot => (l === 'storage2' ? 'storage' : l);

/** The board's empty-row call per line (each starts with «Choose» in English: the tests and voice users find it so). */
const PICK: Record<Line, Text> = {
  cpu: { el: 'Διάλεξε επεξεργαστή', en: 'Choose a processor' },
  mobo: { el: 'Διάλεξε μητρική', en: 'Choose a motherboard' },
  ram: { el: 'Διάλεξε μνήμη', en: 'Choose memory' },
  gpu: { el: 'Διάλεξε κάρτα γραφικών', en: 'Choose a graphics card' },
  cooler: { el: 'Διάλεξε ψύκτρα', en: 'Choose a cooler' },
  storage: { el: 'Διάλεξε δίσκο', en: 'Choose a drive' },
  storage2: { el: 'Πρόσθεσε δεύτερο δίσκο', en: 'Choose a second drive' },
  case: { el: 'Διάλεξε κουτί', en: 'Choose a case' },
  psu: { el: 'Διάλεξε τροφοδοτικό', en: 'Choose a power supply' },
  fan: { el: 'Πρόσθεσε ανεμιστήρες', en: 'Choose case fans' },
};


/** `openLine`: the line whose picker is open, held by the workbench so Review's missing lines can open it. */
// The rows rise in once per visit to the page, not again on every step or mode change (memory only, nothing stored).
let risen = false;

export default function PartList({ state, openLine, setOpen }: { state: BuilderState; openLine: Line | null; setOpen: (l: Line | null) => void }) {
  const lang = useLang();
  const [rise] = useState(() => !risen);
  useEffect(() => {
    risen = true;
  }, []);
  const t = (x: Text) => tr(lang, x);
  const { build, update } = state;
  const findings = state.findings ?? [];
  const pick = (line: Line, m: AnyModel | undefined) => (line === 'storage2' ? state.setStorage2(m ?? null) : update({ ...build, [line]: m }));

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <section className="builder-parts bld-parts" data-rise={rise || undefined} aria-label={t(B.partsLabel)}>
        <div className="builder-table-head label" aria-hidden="true"><span>{t(B.colPart)}</span><span>{t(B.colChoice)}</span><span>{t(B.colPrice)}</span></div>
        {LINES.map((line) => {
          const slot = slotOf(line);
          const Icon = CATEGORIES[slot as Category].icon;
          const m = (line === 'storage2' ? state.storage2 : build[slot]) as AnyModel | undefined;
          const resolved = state.resolvedLines.find((r) => r.line === line);
          const display = resolved?.displayModel ?? (m && resolved ? { ...m, cheapest: resolved.offer } : m);
          const notice = resolved && lineNotice(resolved);
          const isOpen = openLine === line;
          const waiting = line === 'storage2' ? state.pendingStorage2 : state.pending.includes(slot);
          // A saved part the data no longer has (and not replaced since): shown here in its place (Task 3.8).
          const gone = !m && !waiting ? state.gone.find((g) => g.line === line) : undefined;
          const qty = slot === 'fan' ? state.fanQty : 1;
          const optional = line === 'storage2' || slot === 'fan' || optionalSlot(slot, state.optFindings).optional;
          const name = line === 'storage2' ? t(B.storage2) : t(STEP_NAME[slot]);
          return (
            <div key={line} className="builder-part" data-line={line} data-empty={m || waiting || gone ? undefined : ''}>
              <div className="builder-part-main grid grid-cols-[3.5rem_minmax(0,1fr)] items-start gap-3 sm:grid-cols-[3.5rem_minmax(0,1fr)_auto]">
                <div className="builder-part-category">
                  <span className="builder-part-icon" aria-hidden="true"><CategoryArt cat={slot as ArtCategory} size={34} /></span>
                  <span className="min-w-0">
                    <span className="block">{name}</span>
                    <span className="block text-xs font-normal text-faint">{t(optional ? B.optionalPart : B.required)}</span>
                  </span>
                </div>
                {display ? (
                  // The chosen part's photo (the shop's own), the category icon if none.
                  <ProductPhoto image={partImage(display)} size="md" icon={Icon} alt={display.chip} />
                ) : (
                  <span className={`w-14 shrink-0 ${waiting ? 'h-14' : ''}`} aria-hidden="true" />
                )}
                <div className="builder-part-selection min-w-0">
                  {m ? (
                    <>
                      <div className="builder-part-name font-semibold [overflow-wrap:anywhere]">{resolved && (slot === 'psu' || resolved.requestedOffer) ? lineTitle(resolved, lang) : slot === 'gpu' && resolved?.offer.title ? resolved.offer.title : m.chip}</div>
                      {/* The spec line keeps one line (its whole text in the title), so a row never grows when its part arrives (CLS). */}
                      {notice ? (
                        <div className="builder-part-spec text-xs text-muted [overflow-wrap:anywhere]"><span data-offer-notice={resolved?.status}>{t(notice)}{resolved?.status === 'failed' && <button type="button" onClick={() => void state.loadOffers(line, m).catch(() => {})} className="tap ml-2 text-accent">{t(UI.retry)}</button>}</span></div>
                      ) : slot !== 'psu' && (
                        <div className="builder-part-spec truncate text-xs text-muted" title={specLine(slot, display!, lang)}>{specLine(slot, display!, lang)}</div>
                      )}
                      {slot === 'psu' && <div className="min-h-10 text-xs text-muted" data-psu-power>{t(psuPowerText(m.key, m.cheapest as PsuListing))}</div>}
                      <div className="builder-part-fit">
                        <FitBadge rating={ratingOf(findings, line === 'storage2' ? `${m.key}#2` : m.key, state.parts)} lang={lang} />
                      </div>
                    </>
                  ) : waiting && state.slotFailed(slot) ? (
                    // Its step file failed (Review Focus 3): not counted in the total; a retry here.
                    <button type="button" onClick={() => retryOrReload(() => state.wantSlot(slot))} className="tap inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:underline">
                      <RotateCw className="h-4 w-4" aria-hidden="true" /> {t(UI.retry)}
                    </button>
                  ) : waiting ? (
                    // The same three lines as a chosen part (builder.css keeps their heights): the row doesn't move when it arrives.
                    <div role="status" aria-label={t(T.loading)}>
                      <div className="builder-part-name ui-skeleton w-full" />
                      <div className={slot === 'psu' ? 'min-h-10' : 'builder-part-spec'} />
                      <div className="builder-part-fit" />
                    </div>
                  ) : gone ? (
                    <div data-gone-row className="flex flex-col gap-2">
                      <div className="builder-part-name font-semibold [overflow-wrap:anywhere]">{gone.name ?? gone.key}</div>
                      <DataState kind="gone" compact onAction={() => setOpen(line)} />
                    </div>
                  ) : (
                    <div className="text-sm text-faint">— {t(B.notSelected)}</div>
                  )}
                </div>
                <div className={`builder-part-purchase col-span-2 flex min-w-0 flex-wrap items-center justify-between gap-2 sm:col-span-1 sm:col-start-3 sm:row-start-1 sm:max-w-72 ${m || waiting || gone ? 'min-h-14' : ''}`}>
                {display && (!resolved?.requestedOffer || resolved.status === 'chosen') ? (
                  <a
                    href={display?.cheapest.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-price={resolved?.total ?? display.cheapest.price * qty}
                    className="builder-part-price tap flex min-w-32 flex-1 flex-col gap-0.5 hover:underline"
                  >
                    <span className="disp num bld-price">
                      {qty > 1 && <span className="text-sm font-normal text-muted">{qty} × </span>}
                      {formatPrice(display!.cheapest.price, lang)}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs text-fg-soft">
                      {SOURCES[display!.cheapest.source].label}
                      <ExternalLink className="h-3 w-3 text-faint" aria-hidden="true" />
                    </span>
                    <ShipNote m={display!} lang={lang} />
                  </a>
                ) : waiting ? <div className="ui-skeleton h-11 min-w-32 flex-1" /> : null}
                <div className="builder-part-actions flex gap-1">
                  {m || waiting ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setOpen(isOpen ? null : line)}
                        aria-label={t(B.change)}
                        title={`${t(B.change)} ${name}`}
                        className="bld-iconbtn tap-square"
                      >
                        <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => pick(line, undefined)}
                        aria-label={`${t(B.remove)} ${name}`}
                        title={t(B.remove)}
                        className="bld-iconbtn tap-square"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </>
                  ) : gone ? null : (
                    <button
                      type="button"
                      onClick={() => setOpen(isOpen ? null : line)}
                      className="builder-part-choose ui-add tap"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      {t(PICK[line])}
                    </button>
                  )}
                </div>
                </div>
              </div>

              {m ? <ShopChoice key={m.key} state={state} line={line} model={m} lang={lang} /> : waiting ? <div className="builder-part-shop-wait" /> : null}
              {line === 'storage' && m && (m.cheapest as StorageListing).media === 'HDD' && <p className="notice-warn p-2 text-sm">{t(B.hddSystem)}</p>}
              {slot === 'fan' && m && !isOpen && (
                <div className="builder-part-qty">
                  <FanQty state={state} lang={lang} />
                </div>
              )}
              {slot === 'fan' && !m && waiting && <div className="builder-part-qty" />}
              {isOpen && <BottomSheet open side="right" title={name} onClose={() => setOpen(null)}>
                {(close) => (
                  <>
                    {slot === 'fan' && <FanPlanPanel state={state} lang={lang} />}
                    <Picker state={state} slot={slot} line={line} lang={lang} onPicked={close} />
                  </>
                )}
              </BottomSheet>}
            </div>
          );
        })}
        <p className="bld-parts__foot">{t(B.listFoot)}</p>
      </section>
    </div>
  );
}
