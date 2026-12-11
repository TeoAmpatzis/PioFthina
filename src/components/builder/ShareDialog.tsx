// The share dialog (V4 Builder board «Κοινοποίησε το PC σου»): the build's link with Copy, the list in two formats
// (plain text, or a Markdown table for Reddit and forums) shown as it will be copied, then Copy text, Viber, the
// device's own share sheet where the browser has one, and Print. The trigger is the title strip's gradient CTA.
import { useState } from 'react';
import { Copy, Printer, Share2 } from 'lucide-react';
import { Dialog } from '../../ui/overlays';
import { Button } from '../../ui/Button';
import { Segmented } from '../../ui/Segmented';
import { UI } from '../../ui/strings';
import { tr, type Lang } from '../../lib/i18n';

const S = {
  open: { el: 'Κοινοποίηση', en: 'Share' },
  title: { el: 'Κοινοποίησε το PC σου', en: 'Share this build' },
  link: { el: 'Σύνδεσμος του build', en: 'Build link' },
  intro: { el: 'Όποιος ανοίξει τον σύνδεσμο βλέπει τα ίδια κομμάτια, με τις τιμές που ισχύουν όταν τον ανοίξει. Μπορεί να τα αλλάξει χωρίς να πειράξει το δικό σου.', en: 'Anyone who opens the link sees the same parts, at the prices current when they open it. They can change them without touching yours.' },
  content: { el: 'Τα εξαρτήματα και τα καταστήματα που διάλεξες είναι κωδικοποιημένα στον σύνδεσμο. Οι τιμές και οι έλεγχοι ενημερώνονται από τα διαθέσιμα στοιχεία όταν ανοίγει.', en: 'Parts and offer choices are encoded in the link. Prices and checks use available data when it opens.' },
  local: { el: 'Δεν αποθηκεύεται στο cloud. Κράτησε ολόκληρο τον σύνδεσμο· ένα ελλιπές αντίγραφο μπορεί να μην ανοίξει σωστά.', en: 'No cloud storage. Keep the whole link; an incomplete copy may not open correctly.' },
  copy: { el: 'Αντιγραφή', en: 'Copy' },
  copied: { el: 'Αντιγράφηκε.', en: 'Copied.' },
  failed: { el: 'Η αντιγραφή δεν επιτράπηκε. Επίλεξε και αντέγραψε το κείμενο παραπάνω.', en: 'Copy was not allowed. Select and copy the text above.' },
  format: { el: 'Μορφή λίστας', en: 'List format' },
  plain: { el: 'Κείμενο', en: 'Text' },
  table: { el: 'Πίνακας (Reddit, forum)', en: 'Table (Reddit, forums)' },
  copyText: { el: 'Αντιγραφή κειμένου', en: 'Copy text' },
  device: { el: 'Άλλη εφαρμογή', en: 'Other app' },
  print: { el: 'Εκτύπωση', en: 'Print' },
};

interface Props {
  link: string;
  lang: Lang;
  disabled?: boolean;
  copy: (value: string) => Promise<boolean>;
  /** The list as text and as a Markdown table, built when the dialog opens (the shop links arrive later). */
  plain: () => string;
  table: () => string;
}

export default function ShareDialog({ link, lang, disabled = false, copy, plain, table }: Props) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<boolean | null>(null);
  const [kind, setKind] = useState<'plain' | 'table'>('plain');
  const t = (x: { el: string; en: string }) => tr(lang, x);
  const text = open ? (kind === 'plain' ? plain() : table()) : '';
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  return <>
    <button type="button" data-share-open disabled={disabled} onClick={() => { setStatus(null); setOpen(true); }} className="ui-btn ui-btn--primary ui-cta bld-act bld-act--cta tap"><Share2 size={16} aria-hidden="true" />{t(S.open)}</button>
    <Dialog open={open} title={t(S.title)} onClose={() => setOpen(false)} actions={<Button onClick={() => setOpen(false)}>{t(UI.close)}</Button>}>
      <div className="bld-share">
        <p className="text-fg-soft">{t(S.intro)}</p>
        <label htmlFor="dialog-share-link" className="sr-only">{t(S.link)}</label>
        <div className="bld-share__link">
          <input id="dialog-share-link" data-autofocus className="field min-w-0 flex-1 px-3 font-mono text-xs" readOnly value={link} onFocus={(e) => e.currentTarget.select()} />
          <Button variant="primary" onClick={async () => setStatus(await copy(link))}>{t(S.copy)}</Button>
        </div>
        <Segmented label={t(S.format)} value={kind} onChange={setKind} options={(['plain', 'table'] as const).map((k) => ({ v: k, label: t(S[k]) }))} className="self-start" />
        <pre className="bld-share__pre" tabIndex={0} aria-label={t(S.format)}>{text}</pre>
        <div className="bld-share__chips">
          <button type="button" className="bld-act tap" onClick={async () => setStatus(await copy(text))}><Copy className="h-4 w-4" aria-hidden="true" />{t(S.copyText)}</button>
          <a className="bld-act tap" href={`viber://forward?text=${encodeURIComponent(text)}`}>Viber</a>
          {canShare && <button type="button" className="bld-act tap" onClick={() => void navigator.share({ title: t(S.title), text, url: link }).catch(() => {})}><Share2 className="h-4 w-4" aria-hidden="true" />{t(S.device)}</button>}
          <button type="button" className="bld-act tap" onClick={() => window.print()}><Printer className="h-4 w-4" aria-hidden="true" />{t(S.print)}</button>
        </div>
        <p role="status" className={`min-h-[1.5em] ${status === true ? 'text-ok' : 'text-muted'}`}>{status !== null && t(status ? S.copied : S.failed)}</p>
        <p className="border-t border-line pt-3 text-sm text-muted">{t(S.content)} {t(S.local)}</p>
      </div>
    </Dialog>
  </>;
}
