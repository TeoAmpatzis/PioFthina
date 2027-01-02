// /compare's body (V4, Compare.dc.html), a lazy chunk of its own (ComparePage paints the top): the quick answers, the switches,
// the table (sticky head and first column; it scrolls sideways inside its box under 1024 px) and the one-product view with
// same-category suggestions. Rows are aligned by label (lib/compare/table). Nothing is ranked: only the price row may say
// "lowest price"; equal rows fade («Τόνισε τις διαφορές») or go («Μόνο διαφορές»).
import { Check, GitCompareArrows, Plus, RotateCw, Scale, Search, Tag, X } from 'lucide-react';
import { Fragment, lazy, Suspense, useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { useSwapFade } from '../../ui/useSwapFade';
import type { Res } from '../../engine/data/tiers';
import { CATEGORIES } from '../../lib/categories';
import { staleSuggestion } from '../../lib/categoryRules';
import { compareActivate, compareAdd, compareRemoveWithUndo, useCompare } from '../../lib/compare/session';
import { CMP } from '../../lib/compare/strings';
import type { CompareRef } from '../../lib/compare/refs';
import { buildTable, ROW_TEXT, visibleRows, type CompareRow, type RowGroup, type TierText } from '../../lib/compare/table';
import { useCompareItems, type ItemState } from '../../lib/compare/useCompareItems';
import { groupModels, loadData } from '../../lib/data';
import { pickerMatches } from '../../lib/search';
import { formatPrice, timeAgo } from '../../lib/format';
import { fill, T, tr, useLang, type Lang, type Text } from '../../lib/i18n';
import { readBuild } from '../../lib/buildStore';
import { showToast } from '../../lib/toast';
import { headlinePrice } from '../../lib/priceHeadline';
import { navigate } from '../../lib/router';
import { SLOTS, type Slot } from '../../lib/slots';
import { modelSlug } from '../../lib/slug';
import { SOURCES } from '../../lib/sources';
import { visibleName } from '../../lib/titles';
import { CATS } from '../../shell/nav';
import type { Category, GpuListing } from '../../types';
import { Button, LinkButton } from '../../ui/Button';
import { Photo } from '../../ui/Photo';
import { PriceBlock } from '../../ui/PriceBlock';
import { SwitchRow } from '../../ui/SwitchRow';
import { PRICE } from '../../ui/priceStrings';
import { EmptyState, ErrorState, SkeletonRows } from '../../ui/states';
import { UI } from '../../ui/strings';

// The tier explainer and the tier table load after the first paint (the table is large): the cell keeps its height meanwhile.
const TierLabel = lazy(() => import('../../ui/TierLabel').then((m) => ({ default: m.TierLabel })));

/** ✕ / Remove: gone at once, with a toast that puts it back at its place. */
const removeWithUndo = (ref: Parameters<typeof compareRemoveWithUndo>[0], name: string) => {
  showToast({ el: `Αφαιρέθηκε από τη σύγκριση: ${name}`, en: `Removed from the comparison: ${name}` }, compareRemoveWithUndo(ref));
  // The ✕ that had the focus is gone: it goes to the page's heading (ComparePage, tabIndex -1), which every state keeps.
  requestAnimationFrame(() => document.querySelector<HTMLElement>('.cmp-h1')?.focus());
};

const P = {
  empty: { el: 'Δεν υπάρχει τίποτα για σύγκριση ακόμα', en: 'Nothing to compare yet' },
  emptyText: { el: 'Πάτα «Σύγκριση» σε ένα προϊόν, σε οποιαδήποτε κατηγορία.', en: 'Press “Compare” on a product, in any category.' },
  browse: { el: 'Δες τα εξαρτήματα', en: 'Browse parts' },
  remove: { el: 'Αφαίρεσε', en: 'Remove' },
  retry: { el: 'Δοκίμασε ξανά', en: 'Try again' },
  family: { el: 'Όλες οι τιμές του μοντέλου', en: 'All offers for this model' },
  exact: { el: 'Μόνο αυτή η τιμή', en: 'This offer only' },
  only: { el: 'Μόνο διαφορές', en: 'Only differences' },
  fade: { el: 'Τόνισε τις διαφορές', en: 'Highlight differences' },
  lower: { el: 'Χαμηλότερη τιμή', en: 'Lowest price' },
  shared: { el: 'Κοινή σύγκριση', en: 'Shared comparison' },
  sharedNote: { el: 'Αυτή είναι μια σύγκριση από σύνδεσμο. Δεν αλλάζει τη δική σου.', en: 'This comparison comes from a link. It does not change yours.' },
  save: { el: 'Αποθήκευση στη δική μου σύγκριση', en: 'Save to my comparison' },
  invalidText: { el: 'Ζήτα ξανά τον σύνδεσμο από όποιον τον μοιράστηκε ή ξεκίνα νέα σύγκριση.', en: 'Ask the sender for the link again, or start a new comparison.' },
  invalid: { el: 'Ο σύνδεσμος σύγκρισης δεν είναι έγκυρος.', en: 'This comparison link is not valid.' },
  caption: { el: 'Σύγκριση προϊόντων', en: 'Product comparison' },
  loadFailed: { el: 'Δεν φορτώθηκε', en: 'Could not load' },
  changed: { el: 'Τα δεδομένα άλλαξαν ενώ φόρτωνε η σελίδα. Φόρτωσέ την ξανά.', en: 'The data changed while the page was loading. Reload it.' },
  quick: { el: 'Γρήγορη απάντηση', en: 'Quick answer' },
  differ: { el: 'Πού διαφέρουν', en: 'Where they differ' },
  features: { el: '{n} χαρακτηριστικά', en: '{n} features' },
  feature1: { el: '1 χαρακτηριστικό', en: '1 feature' },
  noDiff: { el: 'Ίδια σε ό,τι δηλώνεται', en: 'Same in all that is stated' },
  count: { el: '{n} από 4', en: '{n} of 4' },
  vat: { el: 'Τιμές με ΦΠΑ · {t}', en: 'Prices incl. VAT · {t}' },
  toPc: { el: 'Βάλ’ το στο PC', en: 'Put it in the PC' },
  inPc: { el: 'Μπήκε στο PC: {p}', en: 'In your PC: {p}' },
  checking: { el: 'Έλεγχος…', en: 'Checking…' },
  noFit: { el: 'Δεν μπήκε στο PC: το {p} δεν ταιριάζει. {why}', en: 'Not added: {p} does not fit your build. {why}' },
  added: { el: 'Μπήκε στο PC σου: {p}.', en: 'Added to your PC: {p}.' },
  replaced: { el: 'Το {p} μπήκε στο PC σου στη θέση του {o}.', en: '{p} replaced {o} in your PC.' },
  replacedGeneric: { el: 'Το {p} μπήκε στο PC σου στη θέση του προηγούμενου.', en: '{p} replaced the previous part in your PC.' },
  unverified: { el: 'Ο έλεγχος συμβατότητας δεν ολοκληρώθηκε.', en: 'The compatibility check did not finish.' },
  notPc: { el: 'Δεν μπαίνει στο PC Builder', en: 'Not offered in the PC Builder' },
  addCol: { el: 'Πρόσθεσε', en: 'Add' },
  more: { el: 'έως {n} ακόμα', en: 'up to {n} more' },
  full: { el: 'Έως 4 προϊόντα.', en: 'Up to 4 products.' },
  sameNote: { el: 'Οι αχνές γραμμές είναι ίδιες σε όλα. Πάτα «Μόνο διαφορές» για να φύγουν.', en: 'Faded rows are the same for all. Turn on “Only differences” to hide them.' },
  hiddenNote: { el: '{n} γραμμές κρύβονται γιατί είναι ίδιες σε όλα', en: '{n} rows are hidden because they are the same for all' },
  hidden1: { el: '1 γραμμή κρύβεται γιατί είναι ίδια σε όλα', en: '1 row is hidden because it is the same for all' },
  notStatedNote: { el: '«Δεν δηλώνεται» = καμία από τις πηγές μας δεν το αναφέρει.', en: '“Not stated” = none of our sources states it.' },
  oneTitle: { el: 'Πρόσθεσε ένα δεύτερο για να συγκρίνεις', en: 'Add a second one to compare' },
  oneText: { el: 'Συγκρίνεις έως 4 προϊόντα της ίδιας κατηγορίας. Σε κάθε λίστα πάτα «Σύγκριση» πάνω στην κάρτα του προϊόντος.', en: 'You can compare up to 4 products of the same category. In any list, press “Compare” on the product’s card.' },
  searchIn: { el: 'Ψάξε στη λίστα: {c}', en: 'Search the list: {c}' },
  near: { el: 'Ίδια κατηγορία, κοντινή τιμή', en: 'Same category, close price' },
  matches: { el: 'Αποτελέσματα στην ίδια κατηγορία', en: 'Matches in the same category' },
  noMatches: { el: 'Κανένα προϊόν δεν ταιριάζει.', en: 'No product matches.' },
  plusCompare: { el: '+ Σύγκρινε', en: '+ Compare' },
} satisfies Record<string, Text>;

const GROUP_TITLE: Record<RowGroup, Text> = {
  price: { el: 'Τιμή', en: 'Price' },
  performance: { el: 'Απόδοση', en: 'Performance' },
  memory: { el: 'Μνήμη', en: 'Memory' },
  size: { el: 'Διαστάσεις και ρεύμα', en: 'Size and power' },
  general: UI.specGeneral,
  dimensions: UI.specDimensions,
  power: UI.specPower,
  connections: UI.specConnections,
};

type OkState = Extract<ItemState, { status: 'ok' }>;
const plural = (lang: Lang, n: number, one: Text, many: Text) => (n === 1 ? tr(lang, one) : tr(lang, many).replace('{n}', String(n)));

export default function CompareView({ cat, refs, shared, invalid }: { cat: Category | null; refs: CompareRef[]; shared: boolean; invalid: boolean }) {
  const lang = useLang();
  const browse = (
    <LinkButton variant="primary" href="/parts">
      {tr(lang, P.browse)}
    </LinkButton>
  );
  if (invalid) return <EmptyState title={tr(lang, P.invalid)} text={tr(lang, P.invalidText)} action={browse} />;
  if (!cat || refs.length === 0) return <EmptyState icon={Scale} title={tr(lang, P.empty)} text={tr(lang, P.emptyText)} action={browse} />;
  return <Body cat={cat} refs={refs} shared={shared} />;
}

function Body({ cat, refs, shared }: { cat: Category; refs: CompareRef[]; shared: boolean }) {
  const lang = useLang();
  const saved = useCompare();
  const { states, changed, retry } = useCompareItems(refs);
  const [only, setOnly] = useState(false);
  const [fade, setFade] = useState(true);
  const [tierMod, setTierMod] = useState<typeof import('../../lib/tierText') | null>(null);
  const [saveFailed, setSaveFailed] = useState<Text | null>(null);

  const hasTiers = cat === 'gpu' || cat === 'cpu';
  useEffect(() => {
    if (hasTiers) void import('../../lib/tierText').then(setTierMod);
  }, [hasTiers]);

  const ok = states.filter((s): s is OkState => s.status === 'ok');
  const tier: TierText | undefined = tierMod ? (k, chip, res, vram) => tr(lang, tierMod.tierText(k, chip, res, vram)) : undefined;
  const rows = buildTable(cat, ok.map((s) => s.item), lang, tier, ok[0]?.builtAt.slice(0, 10)).rows;
  const shown = visibleRows(rows, { hideIdentical: only });
  const heads = ok.map((s) => headlinePrice(s.item.listings));
  const groups = Object.keys(saved.groups) as Category[];
  const icon = CATEGORIES[cat].icon;
  const loading = states.some((s) => s.status === 'loading');
  // Columns and rows that come or go (QA M23): the table fades to its new shape; rows of a real table cannot glide.
  const table = useSwapFade<HTMLTableElement>(`${only}|${states.map((s) => s.ref.slug).join()}`);

  if (changed) return <ErrorState detail={tr(lang, P.changed)} onRetry={() => location.reload()} />;

  /** Adds the shared items to the saved group (never evicting): all of them fit and it opens as the saved comparison, or it says why not. */
  const save = () => {
    const results = refs.map(compareAdd);
    if (results.every((r) => r === 'added' || r === 'duplicate')) navigate('/compare', { replace: true });
    else setSaveFailed(results.includes('groups-full') ? CMP.groupsFull : CMP.full);
  };

  const top = shared ? (
    <p role="note" className="cmp-note-box">
      <span>
        <strong>{tr(lang, P.shared)}.</strong> {tr(lang, P.sharedNote)}
      </span>
      <Button size="sm" onClick={save} data-compare-save>
        {tr(lang, P.save)}
      </Button>
      {saveFailed && (
        <span role="alert" className="cmp-warn">
          {tr(lang, saveFailed)}
        </span>
      )}
    </p>
  ) : (
    groups.length > 1 && (
      <div className="cmp-cats" role="group" aria-label={tr(lang, CMP.trayLabel)}>
        {groups.map((c) => (
          <button key={c} type="button" className="cmp-chip tap" aria-pressed={c === cat} onClick={() => compareActivate(c)}>
            {tr(lang, CATS[c].name)}
          </button>
        ))}
      </div>
    )
  );
  const failed = states.some((s) => s.status === 'error') && (
    <div role="alert" className="cmp-fail">
      {tr(lang, P.loadFailed)}
      <Button size="sm" icon={RotateCw} onClick={retry}>
        {tr(lang, P.retry)}
      </Button>
    </div>
  );

  // Until every column has answered the body is a block as tall as it will be, so nothing below it moves (CLS 0).
  if (loading)
    return (
      <>
        {top}
        <div className={refs.length > 1 ? 'cmp-wait cmp-wait--table' : 'cmp-wait'}>
          <SkeletonRows rows={6} />
        </div>
      </>
    );

  if (refs.length === 1)
    return (
      <>
        {top}
        {failed}
        {ok[0] && <One cat={cat} s={ok[0]} rows={rows} shared={shared} />}
        {states[0].status === 'gone' && (
          <EmptyState
            icon={Scale}
            title={tr(lang, CMP.gone)}
            text={refs[0].slug}
            action={shared ? <LinkButton variant="primary" href="/parts">{tr(lang, P.browse)}</LinkButton> : <Button onClick={() => removeWithUndo(refs[0], refs[0].slug)}>{tr(lang, P.remove)}</Button>}
          />
        )}
      </>
    );

  const columns = states.map((s) => ok.indexOf(s as OkState));
  const low = rows[0]?.lower;
  const differ = rows.filter((r) => r.group !== 'price' && (r.status === 'differs' || r.status === 'partial'));
  const hidden = rows.length - shown.length;
  const newest = ok.map((s) => s.updatedAt).filter((t): t is string => !!t).sort()[0];
  const inTable = [...new Set(shown.map((r) => r.group))];
  const unstated = shown.some((r) => !r.id.startsWith('price:') && !r.id.startsWith('tier:') && r.values.some((v) => v == null));

  /** The cells that are more than text: the price (PriceBlock, with the lowest-price badge) and the tier (TierLabel, with its «;»). */
  const special = (row: CompareRow, c: number): ReactNode => {
    if (c < 0) return null;
    if (row.id === 'price:price') {
      const head = heads[c];
      return (
        head && (
          <span className="cmp-pricecell">
            <PriceBlock headline={head} size="md" />
            {row.lower === c && (
              <span data-lowest-badge className="cmp-best">
                {tr(lang, P.lower)}
              </span>
            )}
          </span>
        )
      );
    }
    const l = row.group === 'performance' ? ok[c].item.listings[0] : null;
    if (!l) return null;
    return (
      // the fallback has the text and the «;» circle's room, so the cell does not change height when the explainer arrives
      <Suspense
        fallback={
          <span className="inline-flex items-center gap-1.5">
            <span>{row.values[c]}</span>
            <span className="h-6 w-6" />
          </span>
        }
      >
        <TierLabel bare kind={cat as 'gpu' | 'cpu'} chip={l.chip} res={row.id.slice(5) as Res} vram={cat === 'gpu' ? ((l as GpuListing).vram ?? undefined) : undefined} />
      </Suspense>
    );
  };

  return (
    <>
      {top}
      <section className="cmp-verd" aria-label={tr(lang, P.quick)}>
        {low != null && heads[low] && (
          <div className="cmp-q cmp-q--price">
            <span className="cmp-q__i" aria-hidden="true">
              <Tag />
            </span>
            <span className="cmp-q__t">
              <span className="cmp-q__k">{tr(lang, P.lower)}</span>
              <strong>{ok[low].title}</strong>
              <span className="cmp-q__d">
                {formatPrice(heads[low]!.amount, lang)} · {SOURCES[heads[low]!.listing.source].label}
              </span>
            </span>
          </div>
        )}
        <div className="cmp-q cmp-q--diff">
          <span className="cmp-q__i" aria-hidden="true">
            <GitCompareArrows />
          </span>
          <span className="cmp-q__t">
            <span className="cmp-q__k">{tr(lang, P.differ)}</span>
            <strong>{differ.length ? plural(lang, differ.length, P.feature1, P.features) : tr(lang, P.noDiff)}</strong>
            {differ.length > 0 && <span className="cmp-q__d">{differ.map((r) => r.label.replace(' (VRAM)', '')).join(', ')}</span>}
          </span>
        </div>
      </section>

      <div className="cmp-bar">
        <SwitchRow className="cmp-sw tap" on={only} onChange={setOnly} label={tr(lang, P.only)} />
        <SwitchRow className="cmp-sw tap" on={fade} onChange={setFade} label={tr(lang, P.fade)} />
        <span className="cmp-jump">
          {inTable.map((g) => (
            <button key={g} type="button" className="cmp-chip" onClick={() => document.getElementById(`cmp-g-${g}`)?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })}>
              {tr(lang, GROUP_TITLE[g])}
            </button>
          ))}
        </span>
      </div>

      {failed}

      <div data-compare-scroll className="cmp-wrap">
        <table ref={table} className="cmp-table ui-swap" data-compare-table data-n={states.length} style={{ '--n': states.length } as CSSProperties}>
          <caption className="sr-only">{tr(lang, P.caption)}</caption>
          <thead>
            <tr>
              <th scope="col" className="cmp-lab cmp-lab--head">
                <span className="cmp-count ui-num">{tr(lang, P.count).replace('{n}', String(states.length))}</span>
                <span className="cmp-faint">{tr(lang, P.vat).replace('{t}', timeAgo(newest, lang))}</span>
              </th>
              {states.map((s, i) => (
                <th key={`${i}-${s.ref.slug}-${s.ref.selection?.id ?? ''}`} scope="col" className="cmp-prod">
                  <Head cat={cat} s={s} head={s.status === 'ok' ? heads[ok.indexOf(s)] : null} icon={icon} shared={shared} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((row, n) => (
              <Fragment key={row.id}>
                {(n === 0 || shown[n - 1].group !== row.group) && (
                  <tr className="cmp-grp" id={`cmp-g-${row.group}`}>
                    <th scope="colgroup" colSpan={columns.length + 1}>
                      <span>{tr(lang, GROUP_TITLE[row.group])}</span>
                    </th>
                  </tr>
                )}
                <RowView row={row} columns={columns} lang={lang} special={special} faded={fade && row.status === 'same'} />
              </Fragment>
            ))}
            <tr className="cmp-foot">
              <td colSpan={columns.length + 1}>
                <span>{only ? plural(lang, hidden, P.hidden1, P.hiddenNote) : tr(lang, P.sameNote)}</span>
              </td>
            </tr>
          </tbody>
        </table>
        {!shared && (
          <div className="cmp-more">
            {refs.length < 4 ? (
              <a href={`/${cat}`} className="ui-add cmp-more__in">
                <Plus aria-hidden="true" />
                {tr(lang, P.addCol)}
                <span>{tr(lang, P.more).replace('{n}', String(4 - refs.length))}</span>
              </a>
            ) : (
              <span className="cmp-more__in cmp-more__in--full">{tr(lang, P.full)}</span>
            )}
          </div>
        )}
      </div>
      <p className="cmp-note">{[cat === 'gpu' && tierMod ? tr(lang, tierMod.TIER_SOURCE) : null, unstated ? tr(lang, P.notStatedNote) : null].filter(Boolean).join(' ')}</p>
    </>
  );
}

/** One product's column head: ✕, photo, name, price and source, «Βάλ’ το στο PC». */
function Head({ cat, s, head, icon, shared }: { cat: Category; s: ItemState; head: ReturnType<typeof headlinePrice> | null; icon: (typeof CATEGORIES)[Category]['icon']; shared: boolean }) {
  const lang = useLang();
  const name = s.status === 'ok' ? s.title : s.ref.slug;
  return (
    <div className="cmp-head">
      {!shared && (
        <button type="button" className="cmp-x" aria-label={`${tr(lang, P.remove)} ${name}`} onClick={() => removeWithUndo(s.ref, name)}>
          <X aria-hidden="true" />
        </button>
      )}
      {s.status === 'ok' ? (
        <>
          <span className="cmp-thumb">
            <Photo image={s.image} size="md" icon={icon} alt="" />
          </span>
          <a href={s.href} className="cmp-name">
            {s.title}
          </a>
          <span className="cmp-faint">{tr(lang, s.family ? P.family : P.exact)}</span>
          {head && (
            <span className="cmp-hprice">
              <strong className="disp ui-num">{formatPrice(head.amount, lang)}</strong>
              <span>
                {SOURCES[head.listing.source].label}
                {head.kind === 'plus' ? ` ${tr(lang, PRICE.plusShipping)}` : ''}
              </span>
            </span>
          )}
          <ToPc cat={cat} s={s} />
        </>
      ) : (
        <span className="cmp-faint cmp-head__gone">{tr(lang, s.status === 'gone' ? CMP.gone : s.status === 'error' ? P.loadFailed : T.loading)}</span>
      )}
    </div>
  );
}

/**
 * «Βάλ’ το στο PC»: saves the item into the build as the product page does (lib/buildFit, loaded on click so the compare chunk
 * does not carry the builder's code): an exact offer as itself, a family as its cheapest offer's part; then names what went in.
 */
function ToPc({ cat, s }: { cat: Category; s: OkState }) {
  const lang = useLang();
  const [done, setDone] = useState<{ text: Text; ok: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  if (!(SLOTS as string[]).includes(cat)) return null;
  const slot = cat as Slot;
  const add = async () => {
    setBusy(true);
    const [f, now] = await Promise.all([import('../../lib/buildFit'), import('../../lib/fitNow')]);
    const sel = s.ref.selection;
    const cands = sel ? [] : f.fitCandidates(slot, s.entry);
    const ruledOut = new Set<string>();
    let c = sel ? f.candidateForSelection(slot, s.entry, sel) : f.mainCandidate(cands, s.entry.listings, () => false);
    if (!c?.offered) return setBusy(false), setDone({ text: P.notPc, ok: false });
    // The same rule as the builder's drawer and the product page: a part the engine rules out does not go in.
    let view = await now.checkNow(slot, c, s.builtAt);
    // The cheapest offer is ruled out (a card that needs a bigger PSU): try the next cheapest offer of the family before refusing.
    // An exact chosen offer is never swapped. When every offer is ruled out the cheapest one's reason is shown.
    const first = { c, view };
    while (!sel && view?.state === 'blocked') {
      ruledOut.add(c.key);
      const next = f.mainCandidate(cands, s.entry.listings, (k) => ruledOut.has(k));
      if (!next?.offered || ruledOut.has(next.key)) {
        ({ c, view } = first);
        break;
      }
      c = next;
      view = await now.checkNow(slot, c, s.builtAt);
    }
    setBusy(false);
    if (view?.state === 'blocked') {
      const why = view.findings[0]?.message;
      const text = { el: fill(P.noFit.el, { p: c.part.name, why: why?.el ?? '' }), en: fill(P.noFit.en, { p: c.part.name, why: why?.en ?? '' }) };
      showToast(text);
      return setDone({ text, ok: false });
    }
    const action = f.slotAction(readBuild(), slot, c.key, sel);
    const { undo } = f.addWithUndo(slot, c, s.builtAt, sel);
    const old = action.kind === 'replace' || action.kind === 'switch' ? action.name : null;
    const o = (l: Lang) => (typeof old === 'string' ? old : old ? old[l] : '');
    // A replace whose old part has no name (case, cooler, fan, drive) is still a replace: never "Added".
    const toast =
      action.kind === 'replace' || action.kind === 'switch'
        ? old
          ? { el: fill(P.replaced.el, { p: c.part.name, o: o('el') }), en: fill(P.replaced.en, { p: c.part.name, o: o('en') }) }
          : { el: fill(P.replacedGeneric.el, { p: c.part.name }), en: fill(P.replacedGeneric.en, { p: c.part.name }) }
        : { el: fill(P.added.el, { p: c.part.name }), en: fill(P.added.en, { p: c.part.name }) };
    // The offer that went in: the cheapest listing of the part, by its shop (a family adds its cheapest offer's part).
    const offer = s.entry.listings.filter((l) => c.listings.includes(l.id)).sort((x, y) => x.price - y.price)[0];
    const from = offer ? { el: ` · από ${SOURCES[offer.source].label}, ${formatPrice(offer.price, 'el')}`, en: ` · from ${SOURCES[offer.source].label}, ${formatPrice(offer.price, 'en')}` } : { el: '', en: '' };
    const said = { el: toast.el + from.el, en: toast.en + from.en };
    showToast(view ? said : { el: `${said.el} ${P.unverified.el}`, en: `${said.en} ${P.unverified.en}` }, undo);
    setDone({ text: { el: P.inPc.el.replace('{p}', c.part.name), en: P.inPc.en.replace('{p}', c.part.name) }, ok: true });
  };
  // «Δεν μπαίνει στο PC Builder» is only a note: no check mark, no link.
  return done && !done.ok ? (
    <span className="cmp-pc cmp-pc--done cmp-pc--no" role="status">
      {tr(lang, done.text)}
    </span>
  ) : done ? (
    <a href="/builder" className="cmp-pc cmp-pc--done" role="status">
      <Check aria-hidden="true" />
      {tr(lang, done.text)}
    </a>
  ) : (
    <button type="button" className="cmp-pc" disabled={busy} onClick={() => void add()}>
      {tr(lang, busy ? P.checking : P.toPc)}
    </button>
  );
}

/** `columns`: for each shown column, the index into the table's values (the loaded items), or -1 when it has no data. */
function RowView({ row, columns, lang, special, faded }: { row: CompareRow; columns: number[]; lang: Lang; special: (row: CompareRow, c: number) => ReactNode; faded: boolean }) {
  return (
    <tr className={`cmp-row${faded ? ' cmp-row--same' : ''}`} data-compare-row={row.id} data-status={row.status}>
      <th scope="row" className="cmp-lab">
        <span className="cmp-lab__t">{row.label}</span>
        {row.hint && <span className="cmp-faint">{row.hint}</span>}
      </th>
      {columns.map((c, k) => {
        const v = c >= 0 ? row.values[c] : null;
        const own = special(row, c);
        const sub = c >= 0 ? row.subs?.[c] : null;
        const tone = c >= 0 ? row.tones?.[c] : null;
        return (
          <td key={k} className={`cmp-cell${row.lower === c && c >= 0 ? ' cmp-cell--best' : ''}`}>
            {own ||
              (v != null ? (
                <span className={`cmp-v ui-num${tone ? ` cmp-v--${tone}` : ''}`}>
                  {v}
                  {row.tags[c] && <span className="ui-badge">{row.tags[c]}</span>}
                </span>
              ) : (
                // A product no longer sold has nothing to state: a dash, not a column of «not stated» (D10).
                <span className="cmp-v cmp-v--none">{c < 0 ? '—' : (row.empty ?? tr(lang, ROW_TEXT.notStated))}</span>
              ))}
            {sub && <span className="cmp-faint">{sub}</span>}
          </td>
        );
      })}
    </tr>
  );
}

/** One product (board view "empty"): its card, and a panel to add a second one: the category's search and three models close in price. */
function One({ cat, s, rows, shared }: { cat: Category; s: OkState; rows: CompareRow[]; shared: boolean }) {
  const lang = useLang();
  const cfg = CATEGORIES[cat];
  const head = headlinePrice(s.item.listings);
  const line = rows
    .filter((r) => r.group !== 'price' && r.group !== 'performance' && r.values[0] != null)
    .slice(0, 2)
    .map((r) => r.values[0])
    .join(' · ');
  const [near, setNear] = useState<{ slug: string; name: string; price: number; n: number }[] | null>(null);
  // Live matches of what is typed in the search box: every model of this category (not only the three near in price).
  const [typed, setTyped] = useState('');
  const [pool, setPool] = useState<{ slug: string; name: string; price: number; n: number; text: string }[]>([]);
  useEffect(() => {
    if (shared || !typed.trim() || pool.length) return;
    let live = true;
    void loadData(cat)
      .then((d) => {
        const rows = groupModels(d.latest.listings, cfg as never)
          .filter((m) => m.key !== s.entry.key)
          .map((m) => ({ slug: modelSlug(cat, m), name: visibleName(cat, m.chip, m.cheapest), price: m.cheapest.price, n: m.listings.length, text: `${m.chip} ${cfg.searchText(m.cheapest as never)}` }));
        if (live) setPool(rows);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [cat, cfg, s.entry.key, shared, typed, pool.length]);
  const found = typed.trim() ? pool.filter((m) => pickerMatches(m.text, typed)).slice(0, 6) : [];
  useEffect(() => {
    if (shared || !head) return;
    let live = true;
    void loadData(cat)
      .then((d) => {
        const all = groupModels(d.latest.listings, cfg as never);
        const me = all.find((m) => m.key === s.entry.key);
        // Not a poor match: GPU older series, CPU two sockets older, board another socket, RAM another DDR type.
        const older = (m: (typeof all)[number]) => !!me && (cat === 'mobo' || cat === 'gpu' || m.group === me.group) && staleSuggestion(cat, me.cheapest as never, m.cheapest as never);
        const models = all.filter((m) => !m.pro && m.key !== s.entry.key && !older(m));
        const pick = models
          .sort((a, b) => Math.abs(a.cheapest.price - head.amount) - Math.abs(b.cheapest.price - head.amount))
          .slice(0, 3)
          .map((m) => ({ slug: modelSlug(cat, m), name: visibleName(cat, m.chip, m.cheapest), price: m.cheapest.price, n: m.listings.length }));
        if (live) setNear(pick);
      })
      .catch(() => live && setNear([]));
    return () => {
      live = false;
    };
  }, [cat, cfg, s.entry.key, shared, head?.amount]); // eslint-disable-line react-hooks/exhaustive-deps -- `head` is rebuilt every render; its amount is the input

  return (
    <section className="cmp-one ui-swap" aria-labelledby="cmp-one-h">
      <div className="cmp-one__card">
        <span className="cmp-thumb cmp-thumb--lg">
          <Photo image={s.image} size="lg" icon={cfg.icon} alt="" />
        </span>
        <a href={s.href} className="cmp-one__name">
          {s.title}
        </a>
        {line && <span className="cmp-one__line">{line}</span>}
        {head && (
          <span className="cmp-hprice cmp-hprice--lg">
            <strong className="disp ui-num">{formatPrice(head.amount, lang)}</strong>
            <span>{rows[0]?.subs?.[0]}</span>
          </span>
        )}
        {!shared && (
          <button type="button" className="cmp-one__rm tap" onClick={() => removeWithUndo(s.ref, s.status === 'ok' ? s.title : s.ref.slug)}>
            {tr(lang, P.remove)}
          </button>
        )}
      </div>
      <div className="cmp-one__panel">
        <h2 id="cmp-one-h" className="disp">
          {tr(lang, P.oneTitle)}
        </h2>
        <p>{tr(lang, P.oneText)}</p>
        <form
          role="search"
          className="cmp-search"
          onSubmit={(e) => {
            e.preventDefault();
            const q = String(new FormData(e.currentTarget).get('q') ?? '').trim();
            navigate(q ? `/${cat}?q=${encodeURIComponent(q)}` : `/${cat}`);
          }}
        >
          <Search aria-hidden="true" />
          <input type="search" name="q" aria-label={tr(lang, P.searchIn).replace('{c}', tr(lang, CATS[cat].name))} placeholder={tr(lang, cfg.searchPlaceholder)} value={typed} onChange={(e) => setTyped(e.target.value)} />
        </form>
        {!shared && (
          <>
            <span className="cmp-kick">{tr(lang, typed.trim() ? P.matches : P.near)}</span>
            <div className="cmp-sugg">
              {(typed.trim() ? found : (near ?? [null, null, null])).map((m, i) =>
                m ? (
                  <button key={m.slug} type="button" className="ui-gt cmp-sugg__i" onClick={() => compareAdd({ cat, slug: m.slug })}>
                    <strong>{m.name}</strong>
                    <span className="cmp-faint">{plural(lang, m.n, ROW_TEXT.price1, ROW_TEXT.prices)}</span>
                    <span className="cmp-sugg__p">
                      <span className="disp ui-num">{formatPrice(m.price, lang)}</span>
                      <span className="cmp-sugg__go">{tr(lang, P.plusCompare)}</span>
                    </span>
                  </button>
                ) : (
                  <span key={i} className="ui-skeleton cmp-sugg__i" />
                ),
              )}
            </div>
            {typed.trim() && pool.length > 0 && !found.length && <p className="cmp-faint">{tr(lang, P.noMatches)}</p>}
          </>
        )}
      </div>
    </section>
  );
}
