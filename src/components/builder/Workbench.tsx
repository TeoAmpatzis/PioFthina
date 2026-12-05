// The builder's workbench (step 5 task 11; V4 Builder board): the shared state (src/lib/builderState.ts), the board's
// title strip (breadcrumb, Play title, Share / Copy list / New PC) with the older tools (undo, mode toggle, use and
// budget, saved builds) in a quiet row under it, the measurement notice on one line (C9), the first incompatibility as
// an alert, then the guided walk or the part list with the summary. Its own chunk, after the start screen (rule 11).

import { useEffect, useReducer, useRef, useState, type MouseEvent } from 'react';
import { ArrowLeft, ArrowRight, Check, CircleCheck, ListChecks, ListOrdered, Plus, TriangleAlert } from 'lucide-react';
import type { View } from '../../lib/builderView';
import { onBuildChange, readBuild, writeBuild, type Line, type StoredBuild } from '../../lib/buildStore';
import { decodeShare, isShareParam } from '../../lib/share';
import { builderParams, isFromGuide, writeBuilderParams } from '../../lib/builderView';
import { SOURCE_NAMES } from '../../lib/sources';
import { formatWhole, timeAgo } from '../../lib/format';
import { CATS, href } from '../../shell/nav';
import { NAV } from '../../shell/navLinks';
import Review from './Review';
import SavedBuildsMenu from './SavedBuildsMenu';
import { useBuilderState, type BuilderState } from '../../lib/builderState';
import { ENGINE_TEXT, isAdvice, shownFindings } from '../../lib/builderEngine';
import { closeActive, onSavedChange, readSavedBuilds, setActive } from '../../lib/savedBuilds';
import { SLOTS, type Slot } from '../../lib/slots';
import { STEP_SHORT } from '../../lib/wizard';
import { tr, useLang, type Text } from '../../lib/i18n';
import { ErrorState } from '../../ui/states';
import { Breadcrumbs } from '../../ui/nav';
import { BUILDER as B } from '../../ui/builderStrings';
import GuidedWalk from './GuidedWalk';
import PartList from './PartList';
import Summary from './SummaryBar';
import { CategoryArt, type ArtCategory } from '../../ui/art';
import LivePc from './LivePc';
import CopyList from './CopyList';
import TierCard from './StatusCards';
import PurchaseSummary from './PurchaseSummary';
import PowerBreakdown, { PowerSkeleton } from './PowerBreakdown';
import { Dialog } from '../../ui/overlays';
import { Button } from '../../ui/Button';
import { UI } from '../../ui/strings';
import './builder.css';

const W = {
  title: { el: 'Το PC μου', en: 'My PC' },
  intro: { el: `Φτιάξε το PC σου κομμάτι-κομμάτι, με τις χαμηλότερες τιμές από ${SOURCE_NAMES.length} πηγές.`, en: `Build your PC part by part, with the lowest prices from ${SOURCE_NAMES.length} sources.` },
  savedDevice: { el: 'Αποθηκεύεται στη συσκευή σου', en: 'Saved on your device' },
  savedAgo: { el: 'Αποθηκεύτηκε στη συσκευή σου · {ago}', en: 'Saved on your device · {ago}' },
  newPc: { el: 'Νέο PC', en: 'New PC' },
  newPcQ: { el: 'Νέο PC;', en: 'Start a new PC?' },
  newPcBody: { el: 'Θα αφαιρεθούν τα κομμάτια του τρέχοντος PC. Μπορείς να αναιρέσεις αμέσως μετά.', en: 'This removes the current PC’s parts. You can undo this immediately afterwards.' },
  showFits: { el: 'Δείξε μου συμβατά: {step}', en: 'Show compatible: {step}' },
  noIssue: { el: 'Δεν βρέθηκε ασύμβατο κομμάτι.', en: 'No incompatible part found.' },
  seeChecks: { el: 'Δες τους ελέγχους', en: 'See the checks' },
  peripherals: { el: 'Περιφερειακά', en: 'Peripherals' },
  periNote: { el: 'Προαιρετικά · δεν μπαίνουν στο κόστος του PC', en: 'Optional · not part of the PC total' },
  does: { el: 'Τι κάνει ο Builder', en: 'What the builder does' },
  does1: { el: 'Κρύβει ό,τι δεν ταιριάζει με όσα διάλεξες', en: 'Hides what won’t work with what you chose' },
  does2: { el: 'Δείχνει τη φθηνότερη τιμή κάθε κομματιού', en: 'Shows the lowest price of each part' },
  does3: { el: 'Υπολογίζει πόσο ρεύμα θέλει το PC', en: 'Works out how much power the PC needs' },
  does4: { el: 'Σου δίνει σύνδεσμο να το δείξεις σε φίλους', en: 'Gives you a link to show it to friends' },
} satisfies Record<string, Text>;

/** The board's «Περιφερειακά» strip: links to the four peripheral categories (never builder parts, never in the total). */
const PERIPHERALS = ['monitor', 'mouse', 'headphones', 'mousepad'] as const;

/** The first incompatibility (an error that is not advice) and the line whose picker shows compatible parts. */
function firstIssue(state: BuilderState) {
  const f = shownFindings(state.findings ?? []).find((x) => x.status === 'error' && !isAdvice(x));
  if (!f) return null;
  // The part chosen last in the list order is the one to change (memory against the board, the board against the CPU).
  const lines = f.parts.map((k): Line | null => {
    const p = state.parts.find((x) => x.key === k);
    return p ? (k.endsWith('#2') ? 'storage2' : (p.category as Slot)) : null;
  }).filter((l): l is Line => l != null);
  const order = (l: Line) => (l === 'storage2' ? SLOTS.indexOf('storage') + 0.5 : SLOTS.indexOf(l));
  const line = lines.sort((a, b) => order(b) - order(a))[0] ?? null;
  return { f, line };
}

export default function Workbench({ view, onView }: { view: Exclude<View, 'start'>; onView: (v: View) => void }) {
  const lang = useLang();
  const t = (x: Text) => tr(lang, x);
  const state = useBuilderState();
  const [guidedStep, setGuidedStep] = useState<string | null>(null);
  const { error, wantExtra } = state;
  const [openLine, setOpenLine] = useState<Line | null>(null);
  const [clearing, setClearing] = useState(false);
  const [undo, setUndo] = useState<StoredBuild | null>(null);
  const last = useRef(readBuild());
  const undoing = useRef(false);
  // The saved build that was open when «Νέο PC» ran: Undo opens it again with the parts (null for any other change).
  const undoActive = useRef<string | null>(null);
  // The title reads the open saved build: re-render when `pcBuilds` changes (delete, save, another tab), not only `pcBuild`.
  const [, savedChanged] = useReducer((n: number) => n + 1, 0);
  useEffect(() => onSavedChange(savedChanged), []);
  useEffect(() => onBuildChange((source) => {
    const next = readBuild();
    if (source === 'tab' && !undoing.current && JSON.stringify(next) !== JSON.stringify(last.current)) {
      setUndo(last.current);
      undoActive.current = null;
    }
    last.current = next;
  }), []);
  const newPc = () => {
    const open = readSavedBuilds().active;
    // Detach first: every write of `pcBuild` is mirrored into the open saved build, which would be emptied.
    closeActive();
    state.clear();
    undoActive.current = open;
    setClearing(false);
  };
  const restoreUndo = () => {
    if (!undo) return;
    undoing.current = true;
    if (undoActive.current) setActive(undoActive.current);
    undoActive.current = null;
    writeBuild(undo);
    undoing.current = false;
    setUndo(null);
  };
  const params = builderParams();
  const invalidLink = [...params.keys()].some(isShareParam) && !decodeShare(params);
  const [recovered, setRecovered] = useState(false);
  // "You came from the guide" (from=guide, read from the address on this very render, so the bar is there on first paint).
  // Amount: the build's budget, else its total once every saved part has arrived (a half-loaded sum is not shown); the
  // guide's tier name is not in the address, so the text leaves it out.
  const fromGuide = isFromGuide(params);
  const settled = state.pending.length === 0 && !state.pendingStorage2 && state.resolvedTotal > 0;
  const [latched, setLatched] = useState<number | null>(null);
  if (settled && latched == null) setLatched(Math.round(state.resolvedTotal));
  const guideAmount = state.prefs.budget ?? latched;
  // The guide's «Άνοιξέ το στον builder» leaves its own results address in this history entry: «Πίσω» then steps back
  // into that entry (answers intact). A direct visit to ?from=guide has none and opens a fresh /guide.
  const guideEntry = (history.state as { guide?: string } | null)?.guide;
  const guideHref = guideEntry ?? NAV.find((n) => n.id === 'guide')!.href;
  const backToGuide = (e: MouseEvent<HTMLAnchorElement>) => {
    if (!guideEntry || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    history.back();
  };
  const recover = () => {
    writeBuilderParams((p) => [...p.keys()].filter(isShareParam).forEach((k) => p.delete(k)));
    setRecovered(true);
    onView('quick');
  };

  // A failed index load: the translated message, the detail folded, and a retry (UX-19). The loaders keep their
  // result for the session, so the retry reloads the page.
  if (error) {
    return (
      <div className="card">
        <ErrorState detail={error} onRetry={() => location.reload()} />
      </div>
    );
  }
  // While a build's parts or its checks load, the power card keeps the room of the lines it will list (one per card,
  // CPU, memory, drives, fans; the board; the sum, headroom, card maker's figure and recommended PSU), so nothing
  // under it moves when the estimate arrives (CLS).
  const saved = new Set<string>([...state.parts.map((p) => p.category), ...state.pending]);
  const loading = state.findings === null && !state.engineFailed && saved.size > 0;
  const powerRows = loading ? 2 : 0;
  const empty = saved.size === 0 && !state.storage2 && !state.pendingStorage2 && state.gone.length === 0;

  // The title: the open named build's name, «Το PC μου» once there are parts, else the page's name.
  const named = (() => {
    const s = readSavedBuilds();
    return s.active ? s.builds[s.active] : undefined;
  })();
  const title = named?.name ?? (empty ? 'PC Builder' : t(W.title));
  const subtitle = empty ? t(W.intro) : named ? t(W.savedAgo).replace('{ago}', timeAgo(named.savedAt, lang)) : t(W.savedDevice);
  const issue = view === 'quick' ? firstIssue(state) : null;

  const tools = (
    <div className="bld-tools">
      <button type="button" className="bld-tool tap" disabled={!undo || state.shared} onClick={restoreUndo}>{t(UI.undo)}</button>
      <div role="radiogroup" aria-label={t(B.mode)} className="bld-mode">
        {(['guided', 'quick'] as const).map((m) => {
          const Icon = m === 'guided' ? ListOrdered : ListChecks;
          return (
            <button key={m} type="button" role="radio" aria-checked={view === m} onClick={() => view !== m && onView(m)} className="bld-mode__opt tap">
              <Icon className="h-4 w-4" aria-hidden="true" /> {t(m === 'guided' ? B.stepByStep : B.partList)}
            </button>
          );
        })}
      </div>
      <button type="button" onClick={() => onView('start')} aria-label={t(B.useBudget)} title={t(B.useBudget)} className="bld-tool tap">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> <span className="hidden sm:inline">{t(B.useBudget)}</span>
      </button>
      <SavedBuildsMenu state={state} lang={lang} />
    </div>
  );

  return (
    // Any click, tap or keyboard focus fetches the loaded steps' shop links and search titles (their extra files).
    <div className="builder-workbench bld" onPointerDownCapture={wantExtra} onFocusCapture={wantExtra}>
      <span className="ui-blob ui-blob--p bld-blob" aria-hidden="true" />
      {invalidLink && !recovered ? <section data-shared-recovery className="builder-recovery">
        <h2 className="disp text-3xl">{t({ el: 'Ο σύνδεσμος είναι ελλιπής ή μη έγκυρος', en: 'This build link is incomplete or invalid' })}</h2>
        <p className="text-muted">{t({ el: 'Δεν περιέχει αναγνωρίσιμα εξαρτήματα. Ζήτησε ξανά ολόκληρο τον σύνδεσμο από τον αποστολέα.', en: 'It contains no recognizable parts. Ask the sender for the complete link.' })}</p>
        <div className="flex flex-wrap justify-center gap-2"><Button variant="primary" onClick={recover}>{t({ el: 'Η τρέχουσα λίστα μου', en: 'Use my current list' })}</Button><SavedBuildsMenu state={state} lang={lang} /></div>
      </section> : <>
      {fromGuide && (
        <div data-from-guide className="bld-alert">
          <p className="min-w-0 flex-1 basis-64">
            {t(B.fromGuide).split('{amount}')[0]}
            {/* Until the amount is known its width is reserved, so the line does not move when it arrives. */}
            <span className={`num font-extrabold ${guideAmount == null ? 'invisible' : ''}`} aria-hidden={guideAmount == null || undefined}>{formatWhole(guideAmount ?? 1300, lang)}</span>
            {t(B.fromGuide).split('{amount}')[1]}
          </p>
          <a href={guideHref} onClick={backToGuide} className="tap inline-flex items-center gap-1 font-extrabold text-accent hover:underline">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> {t(B.backToGuide)}
          </a>
        </div>
      )}
      <header className="bld-top">
        <div className="bld-title">
          <Breadcrumbs items={[{ label: t(UI.home), href: '/' }, { label: 'PC Builder' }]} />
          <h1 className="disp">{title.slice(0, title.lastIndexOf(' ') + 1)}<span className="ui-grad-text">{title.slice(title.lastIndexOf(' ') + 1)}</span></h1>
          <p>{subtitle}</p>
        </div>
        <div className="bld-acts">
          {(view === 'quick' || guidedStep !== 'review') && <CopyList state={state} lang={lang} date={state.builtAt ? new Date(state.builtAt).toLocaleDateString(lang === 'el' ? 'el-GR' : 'en-GB') : null} toolbar linkId={view === 'quick' ? undefined : 'toolbar-share-link'} />}
          <button type="button" className="bld-act tap" title={t(W.newPc)} onClick={() => setClearing(true)}><Plus className="h-4 w-4" aria-hidden="true" /><span className="bld-act__label">{t(W.newPc)}</span></button>
        </div>
      </header>
      {tools}
      {state.shared && <div className="bld-alert builder-shared-banner">{t({ el: 'Κοινόχρηστη σύνθεση, με τις τρέχουσες τιμές. Η δική σου λίστα μένει όπως είναι μέχρι να αλλάξεις κάτι.', en: 'Shared build, with current prices. Your own list stays as it is until you edit this one.' })}</div>}
      {/* The compatibility strip: there from the first render whenever the list has parts, one fixed height per width,
          so the first incompatibility arriving with the checks moves nothing under it (CLS 0). The full text of every
          finding stays in the checks below (#builder-checks). */}
      {view === 'quick' && !empty && (
        <div className="bld-status">
          {issue ? (
            <div role="alert" className="bld-issue" data-builder-issue>
              <span className="bld-issue__icon" aria-hidden="true"><TriangleAlert className="h-5 w-5" /></span>
              <div className="min-w-0 flex-1">
                <p className="bld-issue__msg">{t(issue.f.message)}</p>
                {issue.f.fix && <p className="bld-issue__fix">{t(issue.f.fix)}</p>}
              </div>
              {issue.line && (
                <button type="button" className="ui-btn ui-btn--primary ui-cta bld-issue__cta tap" onClick={() => setOpenLine(issue.line)}>
                  {t(W.showFits).replace('{step}', tr(lang, issue.line === 'storage2' ? B.storage2 : STEP_SHORT[issue.line]))}
                </button>
              )}
            </div>
          ) : (
            <p className="bld-status__line">
              {state.findings === null ? (
                t(state.engineFailed ? ENGINE_TEXT.unavailable : ENGINE_TEXT.checking)
              ) : (
                <>
                  <CircleCheck className="h-5 w-5 shrink-0 text-success-fg" aria-hidden="true" />
                  <span>{t(W.noIssue)}</span>
                  <a href="#builder-checks" className="tap font-extrabold text-accent hover:underline">{t(W.seeChecks)}</a>
                </>
              )}
            </p>
          )}
        </div>
      )}
      <div className="builder-columns">
      {view === 'guided' ? (
        <GuidedWalk state={state} header={null} onStep={setGuidedStep} />
      ) : (
        <>
          <div className="bld-main">
            <PartList state={state} openLine={openLine} setOpen={setOpenLine} />
            <section className="bld-peri" aria-labelledby="peri-title">
              <div className="bld-sec-head">
                <h2 id="peri-title">{t(W.peripherals)}</h2>
                <span>{t(W.periNote)}</span>
              </div>
              <div className="bld-peri__grid">
                {PERIPHERALS.map((c) => (
                  <a key={c} href={href.category(c)} className="bld-peri__tile tap">
                    <span className="bld-peri__art" aria-hidden="true"><CategoryArt cat={c as ArtCategory} size={44} /></span>
                    <span className="bld-peri__name">{t(CATS[c].one ?? CATS[c].name)}</span>
                    <ArrowRight className="bld-peri__go h-4 w-4" aria-hidden="true" />
                  </a>
                ))}
              </div>
            </section>
            {/* The checks list of the part-list view (the guided walk has its own Review): a missing line opens its picker here. */}
            {!empty && (
              <section id="builder-checks" aria-labelledby="review-title" className="builder-review bld-card scroll-mt-24">
                <Review state={state} lang={lang} onGo={setOpenLine} compact titleId="review-title" />
              </section>
            )}
          </div>
          <div className="builder-sidebar">
            <LivePc state={state} />
            <Summary state={state} />
            {empty && (
              <section className="bld-card bld-does" aria-labelledby="does-title">
                <h2 id="does-title">{t(W.does)}</h2>
                <ul>
                  {[W.does1, W.does2, W.does3, W.does4].map((x, i) => <li key={i}><Check className="h-4 w-4 shrink-0" aria-hidden="true" />{t(x)}</li>)}
                </ul>
              </section>
            )}
            {/* The power card before the tier card, as on the board; both keep their lines while saved parts arrive (CLS). */}
            {state.power && state.parts.length > 0 ? (
              <PowerBreakdown power={state.power} watts={state.psuWatts} psu={state.build.psu?.cheapest.watts ?? null} lang={lang} />
            ) : powerRows > 0 && <PowerSkeleton rows={powerRows} lang={lang} />}
            {/* Keyed by the build's resolution: a build loaded later (saved, or from a link) resets the card's own choice. */}
            <TierCard key={state.prefs.res ?? ''} state={state} lang={lang} />
            {!empty && <PurchaseSummary state={state} lang={lang} />}
            <p className="bld-foot">{t(B.savedHere)}</p>
          </div>
        </>
      )}
      </div>
      </>}
      <Dialog open={clearing} title={t(W.newPcQ)} onClose={() => setClearing(false)} actions={<><Button onClick={() => setClearing(false)}>{t(UI.cancel)}</Button><Button variant="danger" onClick={newPc}>{t(W.newPc)}</Button></>}>
        {t(W.newPcBody)}
      </Dialog>
    </div>
  );
}
