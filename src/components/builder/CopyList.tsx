// Review's Copy list and share link (step 5 task 13, #27): the list as text (copyList.ts: each line's listing used, its
// price, shop and link, the total, the prices' date and the share link) and the v2 share link (share.ts), each copied
// with the Clipboard API or, where that is refused (some in-app browsers), the old select-and-copy.
import { useEffect, useRef, useState } from 'react';
import { Check, ClipboardCopy, Link2 } from 'lucide-react';
import type { BuilderState } from '../../lib/builderState';
import { copyListText, lineTitle, shopName } from '../../lib/copyList';
import { formatPrice } from '../../lib/format';
import { STEP_NAME } from '../../lib/wizard';
import { tr, type Lang, type Text } from '../../lib/i18n';
import { BUILDER as B } from '../../ui/builderStrings';
import ShareDialog from './ShareDialog';

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { return document.execCommand('copy'); } catch { return false; } finally { ta.remove(); }
  }
}

export default function CopyList({ state, lang, date, toolbar = false, linkId = 'share-link' }: { state: BuilderState; lang: Lang; date: string | null; toolbar?: boolean; linkId?: string }) {
  const t = (x: Text) => tr(lang, x);
  const [copied, setCopied] = useState<'list' | 'link' | null>(null);
  const [failed, setFailed] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const lines = state.resolvedLines;
  const link = state.shareUrl;
  const restoring = state.pending.length > 0 || state.pendingStorage2;
  // The lines' shop links and titles come from each step's extra file: Copy list waits for it; a failed one is said.
  const extra = lines.map((r) => state.extraState[r.line === 'storage2' ? 'storage' : r.line]);
  const linksLoading = extra.includes(undefined);
  const linksMissing = !linksLoading && extra.includes(false);
  // Built when copied, so the shop links (which arrive later) are in it.
  const copy = async (what: 'list' | 'link') => {
    setFailed(false);
    if (await copyText(what === 'list' ? copyListText(lines, { lang, date, link }) : link)) {
      setCopied(what);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(null), 2000);
    } else setFailed(true);
  };
  const plain = () => copyListText(lines, { lang, date, link });
  // The board's Reddit/forum format: a Markdown table of part, choice and price (with its shop), the total, the link.
  const table = () => [
    `| ${t(B.colPart)} | ${t(B.colChoice)} | ${t({ el: 'Τιμή', en: 'Price' })} |`,
    '|---|---|---:|',
    ...lines.map((r) => `| ${t(r.line === 'storage2' ? B.storage2 : STEP_NAME[r.line])} | ${(r.quantity > 1 ? `${r.quantity} × ` : '') + lineTitle(r, lang).replace(/\|/g, '/')} | ${formatPrice(r.total, lang)} (${shopName(r)}) |`),
    `| **${t(B.total)}** | | **${formatPrice(state.resolvedTotal, lang)}** |`,
    '',
    link,
  ].join('\n');
  const button = (what: 'list' | 'link', label: Text, Icon: typeof Link2) => (
    <button
      type="button"
      onClick={() => copy(what)}
      disabled={!lines.length || restoring || (what === 'list' && linksLoading)}
      data-copy={what}
      title={what === 'list' && lines.length > 0 && linksLoading ? t(B.linksLoading) : t(label)}
      className="bld-act tap"
    >
      {copied === what ? <Check className="h-4 w-4" aria-hidden="true" /> : <Icon className="h-4 w-4" aria-hidden="true" />}
      <span className="bld-act__label ui-keep-width" data-other={t(copied === what ? label : B.copied)} aria-live="polite">{t(copied === what ? B.copied : label)}</span>
    </button>
  );
  return (
    <div className={toolbar ? 'builder-copy-toolbar' : 'flex flex-col gap-3'}>
      <div className="flex flex-wrap gap-2">
        <ShareDialog link={link} lang={lang} disabled={restoring || (!lines.length && !state.sharedBuild)} copy={copyText} plain={plain} table={table} />
        {button('list', B.copyList, ClipboardCopy)}
        {button('link', B.copyLink, Link2)}
      </div>
      {failed && <p role="alert" className="text-xs text-warn">{t({ el: 'Η αντιγραφή δεν επιτράπηκε. Αντέγραψε τον σύνδεσμο από την κοινοποίηση.', en: 'Copy was not allowed. Copy the link from the share dialog.' })}</p>}
      {lines.length > 0 && (linksLoading || linksMissing) && (
        // In the header toolbar the short "loading" wait takes no room (it pushed the whole page down, CLS): it is
        // read out, and the disabled button says it on hover. A failure stays visible.
        <p className={toolbar && linksLoading ? 'sr-only' : '-mt-1 text-xs text-muted'} aria-live="polite" data-links={linksLoading ? 'loading' : 'missing'}>
          {t(linksLoading ? B.linksLoading : B.linksMissing)}
        </p>
      )}
      {lines.length > 0 && (
        <div className={toolbar ? 'sr-only' : undefined}>
          <label htmlFor={linkId} className="mb-1 block text-sm font-semibold">
            {t(B.link)}
          </label>
          <input id={linkId} readOnly disabled={restoring} value={restoring ? '' : link} onFocus={(e) => e.currentTarget.select()} className="field w-full py-2 pl-3 pr-3 text-sm text-muted" />
          <p className="mt-1 text-xs text-muted">{t(B.linkHint)}</p>
        </div>
      )}
    </div>
  );
}
