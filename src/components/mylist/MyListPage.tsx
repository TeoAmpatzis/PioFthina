// "My list" (/list, gates G1 + G2; V4 board MyList.dc.html full|move|empty): the products this browser keeps, each with
// its price today and what it did since it was saved, plus the saved PC builds and the comparison this browser holds.
// `?items=…` opens someone else's list read-only: nothing is written to this browser until the button is pressed.
import { Download, Heart, Info, Lock, MonitorSmartphone, Share2, TrendingDown, Upload, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { onBackdrop } from '../../lib/backdrop';
import { CATEGORY_LIST } from '../../lib/routes';
import { formatPrice } from '../../lib/format';
import { fill, T, tr, useLang } from '../../lib/i18n';
import { productImage } from '../../lib/images';
import { allFresh, exportList, LIST_MAX, parseListFile, useMyList, type ListItem, type MergeResult } from '../../lib/myList';
import { showToast } from '../../lib/toast';
import { parseShare, shareSearch } from '../../lib/myListShare';
import { headlinePrice } from '../../lib/priceHeadline';
import { navigate, useQuery } from '../../lib/router';
import { CATS, href } from '../../shell/nav';
import type { SavedBuild } from '../../lib/savedBuilds';
import type { Category } from '../../types';
import { Button } from '../../ui/Button';
import { Breadcrumbs } from '../../ui/nav';
import { Photo } from '../../ui/Photo';
import { PriceBlock } from '../../ui/PriceBlock';
import { PillTabs } from '../../ui/Segmented';
import { useSwapFade } from '../../ui/useSwapFade';
import { Sparkline } from '../../ui/Sparkline';
import { UI } from '../../ui/strings';
import { useLeave } from '../../ui/useLeave';
import { listCompare } from '../../lib/listCompare';
import { builderKey, listToBuilder } from '../../lib/listToBuilder';
import { PAGE_LIST } from './listPageStrings';
import { LIST } from './myListStrings';
import { fall, useEntries, type Loaded } from './useDrops';
import './mylist.css';

/** Every row, loaded or not, has this much room (a name on two lines, the price block, the change line): CLS 0. */
const ROW = 'ui-card flex min-h-[9.5rem] items-start gap-3 p-3';

/** A row's name: the loaded one, else the one saved with it. Without either it says it is loading (never the address's
 *  words), and only a product that is gone or failed falls back to them. `name` is for button labels. */
function nameOf(item: Pick<ListItem, 'cat' | 'slug'>, saved: ListItem | undefined, loaded: Loaded | undefined, loading: string) {
  const known = loaded?.status === 'ok' ? loaded.entry.chip : saved?.name;
  const name = known ?? item.slug.replace(/-/g, ' ');
  return { name, shown: known ?? (loaded ? name : loading), cat: loaded?.status === 'ok' ? loaded.cat : item.cat }; // cat: where the product is now
}

/** Also the home page's "Your list" rows (shell/HomeSections.tsx). */
export function Row({ item, saved, loaded, onRemove }: { item: Pick<ListItem, 'cat' | 'slug'>; saved?: ListItem; loaded?: Loaded; onRemove?: () => void }) {
  const lang = useLang();
  const entry = loaded?.status === 'ok' ? loaded.entry : null;
  const { name, shown, cat } = nameOf(item, saved, loaded, tr(lang, T.loading));
  const change = saved && loaded?.status === 'ok' ? fall(saved, loaded.price) : null;
  const diff = fill(tr(lang, (change ?? 0) > 0 ? LIST.down : LIST.up), { price: formatPrice(Math.abs(change ?? 0) / 100, lang) });
  return (
    <li className={ROW} data-list-item={`${item.cat}/${item.slug}`}>
      <Photo image={entry ? productImage(cat, entry.key, entry.photo) : null} size="md" icon={CATS[cat].icon} alt="" />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted">{tr(lang, CATS[cat].one ?? CATS[cat].name)}</span>
        <a href={href.model(cat, entry?.slug ?? item.slug)} className="line-clamp-2 min-h-10 font-semibold leading-5 text-fg [overflow-wrap:anywhere] hover:text-accent">
          {shown}
        </a>
        {!loaded && <span className="ui-skeleton h-6 w-24" aria-hidden="true" />}
        {entry && <PriceBlock headline={headlinePrice(entry.listings)!} size="md" />}
        {loaded?.status === 'gone' && <span className="text-sm text-muted">{tr(lang, LIST.gone)}</span>}
        {loaded?.status === 'error' && <span className="text-sm text-danger-fg">{tr(lang, LIST.failed)}</span>}
        {change != null && (
          <span data-change={change > 0 ? 'down' : change < 0 ? 'up' : 'same'} className={`ui-num text-sm font-medium ${change > 0 ? 'text-drop' : change < 0 ? 'text-danger-fg' : 'text-muted'}`}>
            {change === 0 ? tr(lang, LIST.same) : diff}
          </span>
        )}
      </div>
      {onRemove && (
        <Button variant="ghost" icon={X} iconOnly className="tap-square shrink-0" title={fill(tr(lang, LIST.removeOf), { name })} aria-label={fill(tr(lang, LIST.removeOf), { name })} onClick={onRemove}>
          {tr(lang, LIST.removeFrom)}
        </Button>
      )}
    </li>
  );
}

/** The page's row (board): photo, name, when and at what price it was saved, the line since then, today's price. */
function Item({ item, saved, loaded, onRemove, mine, pick }: { item: Pick<ListItem, 'cat' | 'slug'>; saved?: ListItem; loaded?: Loaded; onRemove?: () => void; mine?: boolean; pick?: { checked: boolean; onToggle: () => void } }) {
  const lang = useLang();
  // Removing fades the row out first (180 ms), then removes it; Undo cannot start before it is gone.
  const { leaving, close: remove } = useLeave(() => onRemove?.());
  const entry = loaded?.status === 'ok' ? loaded.entry : null;
  const { name, shown, cat } = nameOf(item, saved, loaded, tr(lang, T.loading));
  const change = saved && loaded?.status === 'ok' ? fall(saved, loaded.price) : null;
  const pct = change && saved ? Math.round((Math.abs(change) / Math.round(saved.savedPrice * 100)) * 100) : 0;
  const since = saved && saved.savedPrice > 0 && loaded?.status === 'ok' ? [saved.savedPrice, ...loaded.entry.history.filter((p) => p.d > saved.savedAt).map((p) => p.min), loaded.price] : null;
  const date = saved ? new Date(saved.savedAt).toLocaleDateString(lang === 'el' ? 'el-GR' : 'en-IE', { day: 'numeric', month: 'short' }) : '';
  const link = href.model(cat, entry?.slug ?? item.slug);
  return (
    <li className={`ui-gt list-item${pick ? ' list-item--pick' : ''}${leaving ? ' ui-leave-fade pointer-events-none' : ''}`} data-list-item={`${item.cat}/${item.slug}`}>
      {pick && (
        <label className="list-check">
          <input type="checkbox" className="ui-check" checked={pick.checked} disabled={!entry} onChange={pick.onToggle} aria-label={fill(tr(lang, PAGE_LIST.selLabel), { name })} />
        </label>
      )}
      <span className="list-photo"><Photo image={entry ? productImage(cat, entry.key, entry.photo) : null} size="md" icon={CATS[cat].icon} alt="" /></span>
      <span className="list-head">
        <span className="list-cat">{tr(lang, CATS[cat].one ?? CATS[cat].name)}</span>
        <a className="list-name" href={link}>{shown}</a>
        {mine && <span className="list-note">{tr(lang, PAGE_LIST.inYours)}</span>}
        {saved && (
          <span className="list-saved num">
            {fill(tr(lang, PAGE_LIST.saved), { date, price: formatPrice(saved.savedPrice, lang) })}
            {change ? <span className={change > 0 ? 'list-chip list-chip--down' : 'list-chip list-chip--up'}>{tr(lang, change > 0 ? PAGE_LIST.cheaper : PAGE_LIST.dearer)}</span> : null}
          </span>
        )}
      </span>
      <span className="list-since">
        {since ? (
          <Sparkline pts={since} box={[200, 32]} width="100%" height={32} tone={change! > 0 ? 'ok' : change! < 0 ? 'up' : 'muted'} label={fill(tr(lang, PAGE_LIST.spark), { a: formatPrice(saved!.savedPrice, lang), b: formatPrice(loaded!.status === 'ok' ? loaded!.price : 0, lang) })} />
        ) : <span className="list-spark-room" aria-hidden="true" />}
        {loaded?.status === 'gone' && <span className="list-note">{tr(lang, LIST.gone)}</span>}
        {loaded?.status === 'error' && <span className="list-note list-note--bad">{tr(lang, LIST.failed)}</span>}
        {change != null && (
          <span data-change={change > 0 ? 'down' : change < 0 ? 'up' : 'same'} className={`num list-change ${change > 0 ? 'list-change--down' : change < 0 ? 'list-change--up' : ''}`}>
            {change === 0 ? tr(lang, LIST.same) : `${fill(tr(lang, change > 0 ? LIST.down : LIST.up), { price: formatPrice(Math.abs(change) / 100, lang) })} (${pct}%)`}
          </span>
        )}
      </span>
      <span className="list-price">
        {!loaded && <span className="ui-skeleton h-6 w-24" aria-hidden="true" />}
        {entry && <PriceBlock headline={headlinePrice(entry.listings)!} size="md" />}
        <span className="list-actions">
          <a className="ui-btn ui-btn--primary ui-cta tap list-cta" href={link} aria-label={fill(tr(lang, PAGE_LIST.pricesOf), { name })}>{tr(lang, PAGE_LIST.prices)}</a>
          {onRemove && (
            <Button variant="ghost" icon={X} iconOnly className="tap-square shrink-0" title={fill(tr(lang, LIST.removeOf), { name })} aria-label={fill(tr(lang, LIST.removeOf), { name })} onClick={remove}>
              {tr(lang, LIST.removeFrom)}
            </Button>
          )}
        </span>
      </span>
    </li>
  );
}

/** A list file is a few KB (50 items); anything past this is not one. */
const FILE_MAX = 64 * 1024;

/** «move»: the link and the file to take to another device. «import»: only the file to load (the list may be empty here, a new device). */
function MoveDialog({ mode, url, items, importFile, onClose }: { mode: 'move' | 'import'; url: string; items: ListItem[]; importFile: (incoming: ListItem[]) => MergeResult; onClose: () => void }) {
  const lang = useLang();
  const ref = useRef<HTMLDialogElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const [copied, setCopied] = useState<'copied' | 'failed' | null>(null);
  const [result, setResult] = useState<{ text: string; bad: boolean } | null>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) {
      d.showModal();
      d.querySelector<HTMLElement>(mode === 'move' ? '.list-dlg-link input' : '.list-dlg-file button')?.focus(); // the first thing to use, not the Close button
    }
  }, [mode]);
  const download = () => {
    const today = new Date().toISOString().slice(0, 10);
    const u = URL.createObjectURL(new Blob([exportList(items, today)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = u;
    a.download = `piofthina-list-${today}.json`;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 4000);
  };
  const load = (file: File | undefined) => {
    if (!file) return;
    if (file.size > FILE_MAX) return setResult({ text: tr(lang, PAGE_LIST.fileBig), bad: true });
    void file.text().then((text) => {
      const incoming = parseListFile(text);
      if (!incoming) return setResult({ text: tr(lang, PAGE_LIST.fileBad), bad: true });
      const r = importFile(incoming);
      const parts = [r.added ? fill(tr(lang, PAGE_LIST.fileAdded), { n: r.added }) : tr(lang, PAGE_LIST.fileNothing)];
      if (r.already) parts.push(fill(tr(lang, PAGE_LIST.fileAlready), { n: r.already }));
      if (r.noRoom) parts.push(fill(tr(lang, PAGE_LIST.fileNoRoom), { n: r.noRoom, max: LIST_MAX }));
      setResult({ text: parts.join(' · '), bad: false });
    }, () => setResult({ text: tr(lang, PAGE_LIST.fileBad), bad: true }));
  };
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(null), 3000);
    return () => clearTimeout(t);
  }, [copied]);
  const copy = () => {
    setResult(null);
    return (navigator.clipboard?.writeText(url) ?? Promise.reject(new Error('no clipboard'))).then(() => setCopied('copied'), () => setCopied('failed'));
  };
  return (
    <dialog ref={ref} aria-labelledby="list-move-t" onClose={onClose} onClick={(e) => onBackdrop(e, onClose)} className="ui-dialog ui-enter-pop list-dlg">
      <div className="list-dlg-head">
        <h2 id="list-move-t" className="disp">{tr(lang, mode === 'move' ? PAGE_LIST.moveTitle : PAGE_LIST.importTitle)}</h2>
        <button type="button" className="ui-btn ui-btn--secondary ui-btn--icon tap-square" aria-label={tr(lang, PAGE_LIST.close)} onClick={() => ref.current?.close()}><X aria-hidden="true" className="h-4 w-4" /></button>
      </div>
      <p>{mode === 'move' ? tr(lang, PAGE_LIST.moveText) : fill(tr(lang, PAGE_LIST.importText), { max: LIST_MAX })}</p>
      {mode === 'move' && (
        <div className="list-dlg-link">
          <input className="ui-field" readOnly value={url} aria-label={tr(lang, PAGE_LIST.link)} onFocus={(e) => e.currentTarget.select()} />
          <button type="button" className="ui-btn ui-btn--primary ui-cta tap" onClick={copy}>{tr(lang, PAGE_LIST.copy)}</button>
        </div>
      )}
      <div className="list-dlg-file">
        {mode === 'move' && <button type="button" className="ui-btn ui-btn--secondary tap" onClick={download}><Download aria-hidden="true" className="h-4 w-4" />{tr(lang, PAGE_LIST.fileDownload)}</button>}
        <button type="button" className={`ui-btn ${mode === 'import' ? 'ui-btn--primary ui-cta' : 'ui-btn--secondary'} tap`} onClick={() => picker.current?.click()}><Upload aria-hidden="true" className="h-4 w-4" />{tr(lang, PAGE_LIST.fileUpload)}</button>
        <input ref={picker} type="file" accept=".json,application/json" hidden tabIndex={-1} aria-label={tr(lang, PAGE_LIST.fileUpload)} onChange={(e) => { load(e.currentTarget.files?.[0]); e.currentTarget.value = ''; }} />
      </div>
      <span role="status" className={`list-dlg-status${result?.bad ? ' list-dlg-status--bad' : ''}`}>{result ? result.text : copied && tr(lang, copied === 'copied' ? LIST.copied : LIST.copyFailed)}</span>
      <p className="list-dlg-note"><Lock aria-hidden="true" className="h-4 w-4 shrink-0" />{tr(lang, mode === 'move' ? PAGE_LIST.linkNote : PAGE_LIST.fileNote)}</p>
    </dialog>
  );
}

type Tab = 'all' | 'products' | 'builds' | 'compares';
type Order = 'saved' | 'fall' | 'cheap';

export default function MyListPage() {
  const lang = useLang();
  const query = useQuery();
  const { items, has, remove, add, importFile } = useMyList();
  const shared = useMemo(() => parseShare(query), [query]);
  const rows: Pick<ListItem, 'cat' | 'slug'>[] = shared ?? items;
  const get = useEntries(rows);
  const [copy, setCopy] = useState<'copied' | 'failed' | null>(null);
  useEffect(() => {
    if (!copy) return;
    const t = setTimeout(() => setCopy(null), 3000);
    return () => clearTimeout(t);
  }, [copy]);
  const [now] = useState(() => Date.now());
  const [dialog, setDialog] = useState<'move' | 'import' | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [tab, setTab] = useState<Tab>('all');
  const [order, setOrder] = useState<Order>('saved');
  const [onlyFell, setOnlyFell] = useState(false);
  // The products ticked for «Σύγκρινε τα επιλεγμένα», by `cat/slug`. Kept across sorting and the «only these» filter; an item that is
  // removed, gone or not loaded simply stops counting (see `picked`).
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set());
  // Read once per visit: the builder and the compare tray write these keys on their own pages.
  // The saved builds (lib/savedBuilds.ts, key pcBuilds), read here without the builder's store code (+4.6 KB); opening one loads it.
  const builds = useMemo(() => {
    if (shared) return [];
    try {
      const all: unknown = (JSON.parse(localStorage.getItem('pcBuilds') ?? '{}') as { builds?: unknown }).builds;
      if (!all || typeof all !== 'object') return [];
      return (Object.entries(all) as [string, Partial<SavedBuild>][])
        .filter((e): e is [string, SavedBuild] => typeof e[1]?.name === 'string' && typeof e[1].savedAt === 'string' && typeof e[1].build?.parts === 'object' && e[1].build.parts !== null)
        .sort((a, b) => b[1].savedAt.localeCompare(a[1].savedAt));
    } catch {
      return [];
    }
  }, [shared]);
  const compares = useMemo(() => {
    if (shared) return [];
    try {
      // The compare tray's key (lib/compare/store.ts STORAGE_KEY), read here without its code (refs pull the registry: +10 KB).
      const groups: unknown = (JSON.parse(localStorage.getItem('pfCompare:v1') ?? localStorage.getItem('bdCompare:v1') ?? '{}') as { groups?: unknown }).groups;
      if (!groups || typeof groups !== 'object') return [];
      return (Object.entries(groups) as [Category, unknown][]).filter((e): e is [Category, unknown[]] => CATEGORY_LIST.includes(e[0]) && Array.isArray(e[1]) && e[1].length > 0);
    } catch {
      return [];
    }
  }, [shared]);

  const shareUrl = `${location.origin}/list${shareSearch(items)}`;
  const copyLink = () =>
    (navigator.clipboard?.writeText(shareUrl) ?? Promise.reject(new Error('no clipboard'))).then(
      () => setCopy('copied'),
      () => setCopy('failed'),
    );

  // "Add them to my list": what is not on it yet and still sold, at today's price, up to the room left (the first of the link first).
  // Counted by the slug the loaded entry has now (an item that moved by alias), never the slug of the link.
  const loading = (shared ?? []).some((r) => !get(r));
  const resolved = (shared ?? []).flatMap((r) => {
    const l = get(r);
    return l?.status === 'ok' ? [{ cat: l.cat, slug: l.entry.slug, savedPrice: l.price, name: l.entry.chip }] : [];
  });
  const missing = resolved.filter((r, i) => !has(r.cat, r.slug) && resolved.findIndex((x) => x.cat === r.cat && x.slug === r.slug) === i);
  // Pressed before the prices are in: the click is kept (for this link) and runs when they arrive.
  const [queued, setQueued] = useState<string | null>(null);
  if (queued !== null && queued !== query) setQueued(null); // left the link: Back to it must not add again
  const waiting = loading && queued === query;
  const addNow = () => {
    add(missing);
    navigate('/list');
  };
  const addThem = () => (loading ? setQueued(query) : addNow());
  useEffect(() => {
    if (queued === query && !loading && missing.length) addNow(); // nothing loaded: stay, the rows say why
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once, when the last price arrives
  }, [queued, query, loading]);

  // What each saved item did since it was saved (cents, > 0 = cheaper); null until it has loaded.
  const changeOf = (i: ListItem) => { const l = get(i); return l?.status === 'ok' ? fall(i, l.price) : null; };
  const allLoaded = items.every((i) => get(i));
  const fell = items.filter((i) => (changeOf(i) ?? 0) > 0);
  const most = fell.reduce<ListItem | null>((m, i) => (!m || changeOf(i)! / i.savedPrice > changeOf(m)! / m.savedPrice ? i : m), null);
  const mostName = most ? (() => { const l = get(most); return l?.status === 'ok' ? l.entry.chip : most.name ?? most.slug; })() : '';
  const priceOf = (i: ListItem) => { const l = get(i); return l?.status === 'ok' ? l.price : Infinity; };
  // Unloaded or gone items sort last (±Infinity); comparing, not subtracting, so two of them tie instead of giving NaN.
  const cmp = (x: number, y: number) => (x === y ? 0 : x < y ? -1 : 1);
  const fallPct = (i: ListItem) => { const c = changeOf(i); return c == null ? -Infinity : c / (i.savedPrice || 1); };
  const shown = shared
    ? rows
    : (onlyFell ? fell : items).slice().sort((a, b) => (order === 'fall' ? cmp(fallPct(b), fallPct(a)) : order === 'cheap' ? cmp(priceOf(a), priceOf(b)) : 0));
  const keyOf = (r: Pick<ListItem, 'cat' | 'slug'>) => `${r.cat}/${r.slug}`;
  // Two saved items can resolve to the same model (an old alias): one ref, or the comparison link would be refused as a duplicate.
  const picked = items
    .flatMap((i) => {
      const l = get(i);
      return ticked.has(keyOf(i)) && l?.status === 'ok' ? [{ cat: l.cat, slug: l.entry.slug, bKey: builderKey(l.cat, l.entry), name: l.entry.chip }] : [];
    })
    .filter((p, n, all) => all.findIndex((q) => q.cat === p.cat && q.slug === p.slug) === n);
  const verdict = listCompare(picked.map((p) => p.cat));
  // «Βάλ' τα στο PC Builder»: the ticked parts open as a shared build (the visitor's own build stays until they edit it).
  const toBuilder = listToBuilder(picked.map((p) => ({ cat: p.bKey ? p.cat : '-', key: p.bKey ?? '', name: p.name })));
  const toBuilderNow = () => {
    if (toBuilder.kind !== 'ok') return;
    // The share code and the build store load on this click, not with the page.
    void import('../../lib/share').then((m) => {
      const { storage2, ...rest } = toBuilder.parts;
      const names = Object.fromEntries(Object.entries(toBuilder.parts).map(([l, v]) => [l, v!.name]));
      navigate(m.encodeShare({ parts: Object.fromEntries(Object.entries(rest).map(([l, v]) => [l, { key: v!.key }])), ...(storage2 && { storage2: { key: storage2.key } }) }, names));
    });
  };
  const toggle = (r: Pick<ListItem, 'cat' | 'slug'>) =>
    setTicked((t) => { const n = new Set(t); if (!n.delete(keyOf(r))) n.add(keyOf(r)); return n; });
  const compareThem = () => {
    if (verdict.kind !== 'ok') return;
    // The refs code pulls the category registry (+10 KB), so it loads on this click, like the saved builds' button.
    void import('../../lib/compare/refs').then((m) => {
      const q = m.shareSearch(verdict.cat, picked);
      if (q) navigate(`/compare${q}`);
    });
  };
  const pickedCats = new Set(picked.map((p) => p.cat)).size;
  const selection = (cls: string) => (
    <section className={`list-sel ui-gt ${cls}`} data-picked={picked.length} aria-label={tr(lang, PAGE_LIST.selTitle)}>
      <strong className="list-sel-text">
        {picked.length === 0 ? tr(lang, PAGE_LIST.selEmpty) : (picked.length === 1 ? tr(lang, PAGE_LIST.selOne) : fill(tr(lang, PAGE_LIST.selMany), { n: picked.length })) + (pickedCats > 1 ? fill(tr(lang, PAGE_LIST.selCats), { k: pickedCats }) : '')}
      </strong>
      <button type="button" className="ui-btn ui-btn--primary ui-cta tap" disabled={verdict.kind !== 'ok'} onClick={compareThem}>{tr(lang, PAGE_LIST.selCompare)}</button>
      <span className="list-sel-hint">{verdict.kind === 'many' ? tr(lang, PAGE_LIST.selTooMany) : verdict.kind === 'ok' ? ' ' : tr(lang, PAGE_LIST.selNeed)}</span>
      <button type="button" className="ui-btn ui-btn--secondary tap" disabled={toBuilder.kind !== 'ok'} onClick={toBuilderNow}>{tr(lang, PAGE_LIST.selBuilder)}</button>
      <span className="list-sel-hint">{toBuilder.kind === 'ok' ? ' ' : tr(lang, toBuilder.kind === 'bad' && toBuilder.why === 'cat' ? PAGE_LIST.selBuilderCat : PAGE_LIST.selBuilderDup)}</span>
      <button type="button" className="list-sel-clear" disabled={picked.length === 0} onClick={() => setTicked(new Set())}>{tr(lang, PAGE_LIST.selClear)}</button>
      <span className="list-sel-note">{tr(lang, PAGE_LIST.selNote)}</span>
    </section>
  );
  const empty = !shared && items.length === 0 && builds.length === 0 && compares.length === 0;
  // A tab with nothing in it is not offered (owner 2026-11-29); one that was open and emptied falls back to "All".
  const tabs = ([
    { v: 'all', label: tr(lang, PAGE_LIST.all), n: items.length + builds.length + compares.length },
    { v: 'products', label: tr(lang, PAGE_LIST.products), n: items.length },
    { v: 'builds', label: tr(lang, PAGE_LIST.builds), n: builds.length },
    { v: 'compares', label: tr(lang, PAGE_LIST.compares), n: compares.length },
  ] as { v: Tab; label: string; n: number }[]).filter((t) => t.v === 'all' || t.n > 0);
  const shownTab: Tab = tabs.some((t) => t.v === tab) ? tab : 'all';
  const show = (t: Tab) => shownTab === 'all' || shownTab === t;
  const main = useSwapFade<HTMLDivElement>(`${shownTab}|${order}|${onlyFell}`); // another tab or order fades in (QA M24)

  return (
    <div className="list-page">
      <div className="list-top">
        <div className="list-intro">
          <Breadcrumbs items={[{ label: tr(lang, UI.home), href: '/' }, { label: tr(lang, PAGE_LIST.title) }]} />
          <h1 ref={heading} tabIndex={-1} className="disp list-h1"><Heart aria-hidden="true" className="list-h1-heart" />{tr(lang, PAGE_LIST.title)}</h1>
          <p className="list-where"><MonitorSmartphone aria-hidden="true" className="h-4 w-4 shrink-0" />{tr(lang, PAGE_LIST.where)}</p>
        </div>
        {!shared && items.length > 0 && (
          <div className="list-top-actions">
            <button type="button" className="ui-btn ui-btn--primary ui-cta tap" aria-haspopup="dialog" onClick={() => setDialog('move')}><MonitorSmartphone aria-hidden="true" className="h-4 w-4" />{tr(lang, PAGE_LIST.move)}</button>
            <Button variant="secondary" icon={Share2} className="tap" onClick={copyLink}>{tr(lang, LIST.copy)}</Button>
            <span role="status" className="list-copy-status">{copy && tr(lang, copy === 'copied' ? LIST.copied : LIST.copyFailed)}</span>
          </div>
        )}
        {!shared && items.length === 0 && !empty && (
          <div className="list-top-actions">
            <button type="button" className="ui-btn ui-btn--secondary tap" aria-haspopup="dialog" onClick={() => setDialog('import')}><MonitorSmartphone aria-hidden="true" className="h-4 w-4" />{tr(lang, PAGE_LIST.haveElsewhere)}</button>
          </div>
        )}
      </div>
      {/* Outside the empty / full branches: a first import turns the empty page into a full one, and the result line must stay. */}
      {dialog && <MoveDialog mode={dialog} url={shareUrl} items={items} importFile={importFile} onClose={() => { setDialog(null); setTimeout(() => { if (document.activeElement === document.body) heading.current?.focus(); }, 0); }} />}

      {shared === null && <p role="alert" className="list-bad">{tr(lang, LIST.badLink)}</p>}
      {shared && (
        <div className="list-shared ui-gt">
          <p><Info className="h-4 w-4 shrink-0" aria-hidden="true" />{tr(lang, LIST.shared)}</p>
          <div className="list-shared-actions">
            <Button variant="primary" icon={Heart} className="tap" disabled={waiting || (!loading && missing.length === 0)} aria-busy={waiting || undefined} onClick={addThem}>{tr(lang, waiting ? T.loading : LIST.addThem)}</Button>
            <a className="ui-btn ui-btn--secondary tap" href="/list">{tr(lang, LIST.mine)}</a>
            {missing.length > LIST_MAX - items.length && <span className="list-muted">{fill(tr(lang, LIST.full), { n: Math.max(LIST_MAX - items.length, 0) })}</span>}
          </div>
        </div>
      )}

      {!shared && items.length > 0 && !(allLoaded && !fell.length && allFresh(items, now)) && (
        <div className={`list-news${fell.length ? ' list-news--fell' : ''}`} aria-live="polite">
          <span className="list-news-icon" aria-hidden="true"><TrendingDown className="h-5 w-5" /></span>
          <span className="list-news-text">
            <strong>{!allLoaded ? tr(lang, PAGE_LIST.checking) : fell.length === 1 ? tr(lang, PAGE_LIST.fellOne) : fell.length ? fill(tr(lang, PAGE_LIST.fell), { n: fell.length }) : tr(lang, PAGE_LIST.noFall)}</strong>
            {allLoaded && most && <span>{fill(tr(lang, PAGE_LIST.most), { name: mostName })}</span>}
          </span>
          {allLoaded && fell.length > 0 && (
            <button type="button" className="ui-btn ui-btn--secondary tap list-news-btn" aria-pressed={onlyFell} onClick={() => setOnlyFell(!onlyFell)}>{tr(lang, onlyFell ? PAGE_LIST.showAll : PAGE_LIST.onlyThese)}</button>
          )}
        </div>
      )}

      {empty ? (
        <section className="list-empty ui-gt ui-swap" aria-labelledby="list-empty-t">
          <span className="list-empty-icon" aria-hidden="true"><Heart /></span>
          <h2 id="list-empty-t" className="disp">{tr(lang, LIST.empty)}</h2>
          <p>{tr(lang, PAGE_LIST.emptyText)}</p>
          <div className="list-empty-actions">
            <a className="ui-btn ui-btn--primary ui-cta tap" href="/deals">{tr(lang, PAGE_LIST.toDeals)}</a>
            <a className="ui-btn ui-btn--secondary tap" href={href.parts}>{tr(lang, PAGE_LIST.toParts)}</a>
            <button type="button" className="ui-btn ui-btn--secondary tap" aria-haspopup="dialog" onClick={() => setDialog('import')}><MonitorSmartphone aria-hidden="true" className="h-4 w-4" />{tr(lang, PAGE_LIST.haveElsewhere)}</button>
          </div>
          <p className="list-muted">{tr(lang, LIST.note)}</p>
        </section>
      ) : (
        <>
          {!shared && (
            <div className="list-bar">
              <PillTabs
                label={tr(lang, PAGE_LIST.tabs)}
                value={shownTab}
                onChange={setTab}
                className="list-tabs"
                options={tabs}
              />
              {show('products') && items.length > 1 && (
                <label className="list-sort">{tr(lang, PAGE_LIST.sort)}<select className="ui-field" value={order} onChange={(e) => setOrder(e.target.value as Order)}>
                  <option value="saved">{tr(lang, PAGE_LIST.sortSaved)}</option>
                  <option value="fall">{tr(lang, PAGE_LIST.sortFall)}</option>
                  <option value="cheap">{tr(lang, PAGE_LIST.sortCheap)}</option>
                </select></label>
              )}
            </div>
          )}
          <div className="list-layout">
            <div ref={main} className="list-main">
              {show('products') && rows.length > 0 && (
                <section aria-labelledby="list-products-t">
                  <div className="list-sec-head"><h2 id="list-products-t" className="disp">{tr(lang, PAGE_LIST.products)}</h2>{!shared && <span className="list-muted num">{fill(tr(lang, LIST.count), { n: items.length })}</span>}</div>
                  {!shared && selection('list-sel--inline')}
                  <ul className="list-items">
                    {shown.map((r) => {
                      const saved = shared ? undefined : items.find((i) => i.cat === r.cat && i.slug === r.slug);
                      return <Item key={`${r.cat}/${r.slug}`} item={r} saved={saved} loaded={get(r)} mine={!!shared && (has(r.cat, r.slug) || (() => { const l = get(r); return l?.status === 'ok' && has(l.cat, l.entry.slug); })())} pick={saved ? { checked: ticked.has(keyOf(r)), onToggle: () => toggle(r) } : undefined} onRemove={saved ? () => { const l = get(r); const { name } = nameOf(r, saved, l, ''); showToast({ el: fill(LIST.removed.el, { name }), en: fill(LIST.removed.en, { name }) }, remove(saved)); } : undefined} />;
                    })}
                  </ul>
                </section>
              )}
              {!shared && items.length === 0 && show('products') && <p className="list-muted list-none">{tr(lang, LIST.empty)}</p>}
              {show('builds') && builds.length > 0 && (
                <section aria-labelledby="list-builds-t">
                  <div className="list-sec-head"><h2 id="list-builds-t" className="disp">{tr(lang, PAGE_LIST.builds)}</h2></div>
                  <ul className="list-cards">
                    {builds.map(([id, b]) => {
                      const slots = Object.keys(b.build.parts) as Category[];
                      const n = slots.length + (b.build.storage2 ? 1 : 0);
                      return (
                        <li key={id} className="ui-gt list-build">
                          <strong className="list-build-name">{b.name}</strong>
                          <span className="list-build-icons" aria-hidden="true">{slots.map((s) => { const Icon = CATS[s]?.icon; return Icon ? <span key={s}><Icon /></span> : null; })}</span>
                          <span className="list-muted">{fill(tr(lang, n === 1 ? PAGE_LIST.part1 : PAGE_LIST.parts), { n })} · {fill(tr(lang, PAGE_LIST.savedOn), { date: new Date(b.savedAt).toLocaleDateString(lang === 'el' ? 'el-GR' : 'en-IE', { day: 'numeric', month: 'short' }) })}</span>
                          <button type="button" className="ui-btn ui-btn--secondary tap list-build-open" aria-label={fill(tr(lang, PAGE_LIST.openBuild), { name: b.name })} onClick={() => void import('../../lib/savedBuilds').then((m) => m.openBuild(id) && navigate('/builder'))}>{tr(lang, PAGE_LIST.open)}</button>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              )}
              {show('compares') && compares.length > 0 && (
                <section aria-labelledby="list-compares-t">
                  <div className="list-sec-head"><h2 id="list-compares-t" className="disp">{tr(lang, PAGE_LIST.compares)}</h2></div>
                  <ul className="list-cards">
                    {compares.map(([cat, refs]) => (
                      <li key={cat} className="ui-gt list-compare">
                        <span><strong>{tr(lang, CATS[cat].name)}</strong><span className="list-muted num">{fill(tr(lang, PAGE_LIST.inCompare), { n: refs.length })}</span></span>
                        <a className="list-link" href={`/compare?cat=${cat}`}>{tr(lang, PAGE_LIST.openCompare)} →</a>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
            {!shared && (
              <aside className="list-aside">
                {show('products') && items.length > 0 && selection('list-sel--aside')}
                <section className="list-where-card">
                  <h2>{tr(lang, PAGE_LIST.whereTitle)}</h2>
                  <p>{tr(lang, LIST.note)}</p>
                </section>
              </aside>
            )}
          </div>
        </>
      )}
    </div>
  );
}
