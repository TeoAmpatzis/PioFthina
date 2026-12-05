import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, Check, Copy, Info, Mail, X } from 'lucide-react';
import DeleteMyData from './DeleteMyData';
import { ABOUT, CONTACT, PRIVACY, PRIVACY_META, TERMS_META, HOW_PRICES, TERMS, type InfoPageContent, type InfoSection } from '../content/pages';
import { tr, useLang, type Lang, type Text } from '../lib/i18n';
import { CATEGORY_LIST, type InfoPage as InfoPageId } from '../lib/routes';
import { CONTACT_EMAIL } from '../lib/site';
import { MailArt } from '../ui/MailArt';
import { SOURCE_NAMES } from '../lib/sources';
import { useSite } from '../shell/site';
import './info.css';

// Inline markup allowed in page text: [label](url), **bold**, `code`.
const INLINE = /\[([^\]]+)\]\(([^)]+)\)|\*\*([^*]+)\*\*|`([^`]+)`/g;

function inline(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(INLINE)) {
    if (m.index! > last) out.push(text.slice(last, m.index));
    const key = m.index;
    if (m[1]) {
      const external = /^https?:/.test(m[2]);
      out.push(
        <a
          key={key}
          href={m[2]}
          className="font-medium text-accent underline decoration-accent/40 underline-offset-2 transition-colors duration-150 hover:decoration-accent"
          {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
        >
          {m[1]}
        </a>,
      );
    } else if (m[3]) {
      out.push(
        <strong key={key} className="font-semibold text-fg">
          {m[3]}
        </strong>,
      );
    } else {
      out.push(
        <code key={key} className="rounded bg-hover px-1 py-0.5 font-mono text-[0.9em] text-fg">
          {m[4]}
        </code>,
      );
    }
    last = m.index! + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

const CONTENT: Record<InfoPageId, InfoPageContent> = { about: ABOUT, contact: CONTACT, privacy: PRIVACY, 'how-prices': HOW_PRICES, terms: TERMS };

const ON_PAGE = { el: 'Σε αυτή τη σελίδα', en: 'On this page' };
const STATS = {
  prices: { el: 'τιμές που ελέγχουμε κάθε μέρα', en: 'prices we check every day' },
  sources: { el: 'πηγές τιμών', en: 'price sources' },
  cats: { el: 'κατηγορίες προϊόντων', en: 'product categories' },
  free: { el: 'Δωρεάν, χωρίς λογαριασμό', en: 'Free, no account' },
};

const MORE = { el: 'Περισσότερα', en: 'More' };
const COPY = {
  button: { el: 'Αντιγραφή', en: 'Copy' },
  copied: { el: 'Αντιγράφηκε.', en: 'Copied.' },
  failed: { el: 'Δεν αντιγράφηκε: η διεύθυνση είναι επιλεγμένη, πάτα Ctrl+C.', en: 'Could not copy: the address is selected, press Ctrl+C.' },
};

/** Contact hero: the address once, a mailto button and a copy button (desktops often have no mail client). */
function ContactHero({ lang }: { lang: Lang }) {
  const link = useRef<HTMLAnchorElement>(null);
  const [state, setState] = useState<'copied' | 'failed' | null>(null);
  useEffect(() => {
    if (!state) return;
    const t = setTimeout(() => setState(null), 3000);
    return () => clearTimeout(t);
  }, [state]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(CONTACT_EMAIL);
      setState('copied');
    } catch {
      // Clipboard blocked or missing: select the visible address so Ctrl+C works.
      const sel = getSelection();
      if (link.current && sel) { const r = document.createRange(); r.selectNodeContents(link.current); sel.removeAllRanges(); sel.addRange(r); }
      setState('failed');
    }
  };
  return (
    <div className="info-contact ui-glass mail-hover">
      <MailArt size="lg" />
      <div className="info-contact-body">
        <div className="info-contact-row">
          <a ref={link} className="ui-btn ui-btn--primary ui-cta tap info-mail" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
          <button type="button" className="ui-btn ui-btn--secondary tap info-copy" onClick={copy}><Copy aria-hidden="true" />{tr(lang, COPY.button)}</button>
        </div>
        <span className="info-copy-status" role="status" aria-live="polite">{state && tr(lang, COPY[state])}</span>
      </div>
    </div>
  );
}

function Cell({ text, lang }: { text: Text; lang: Lang }) {
  // A line break folds the rest of the cell under «More» (the privacy table: one line per key, no fact dropped).
  const [head, ...rest] = tr(lang, text).split('\n');
  return rest.length ? <>{inline(head)}<details className="info-more"><summary>{tr(lang, MORE)}</summary>{inline(rest.join(' '))}</details></> : <>{inline(head)}</>;
}

const MARK = { ok: <Check aria-hidden="true" />, no: <X aria-hidden="true" />, dot: <span aria-hidden="true" /> };

function Section({ s, lang, page }: { s: InfoSection; lang: Lang; page: InfoPageId }) {
  const t = (x: Text) => inline(tr(lang, x));
  return (
    <section id={s.id} className="info-section">
      <h2 className="info-heading disp">
        {s.icon === Mail ? <MailArt size="sm" /> : s.icon && <span className="info-icon"><s.icon aria-hidden="true" /></span>}
        {tr(lang, s.heading)}
      </h2>
      {s.paragraphs?.map((p, i) => <p key={i}>{t(p)}</p>)}
      {s.cards && (
        <ol className="info-cards">
          {s.cards.map((c) => (
            <li key={c.k}>
              <span className="disp ui-grad-text" aria-hidden="true">{c.k}</span>
              <strong>{tr(lang, c.title)}</strong>
              <span>{t(c.text)}</span>
            </li>
          ))}
        </ol>
      )}
      {s.bullets && (
        <ul className={`info-list info-list--${s.mark ?? 'ok'}`}>
          {s.bullets.map((b, i) => (
            <li key={i}>{MARK[s.mark ?? 'ok']}<span>{t(b)}</span></li>
          ))}
        </ul>
      )}
      {s.table && (
        <table className="info-table">
          <thead>
            <tr>{s.table.head.map((h, i) => <th key={i} scope="col">{tr(lang, h)}</th>)}</tr>
          </thead>
          <tbody>
            {s.table.rows.map((r, i) => (
              <tr key={i}>{r.map((c, j) => <td key={j}><Cell text={c} lang={lang} /></td>)}</tr>
            ))}
          </tbody>
        </table>
      )}
      {s.note && (
        <div className="info-note">
          <Info aria-hidden="true" />
          <span>{t(s.note)}</span>
        </div>
      )}
      {page === 'privacy' && s.id === 'browser' && <DeleteMyData />}
    </section>
  );
}

/**
 * A text page (About, How prices, Contact, Privacy, Terms; Pages board doc layout): the hero is App.tsx's (title and
 * intro paint with the first script), this chunk adds its extras into the hero's slot (About numbers, the privacy date,
 * the contact address) in the same frame as the article, so nothing that was on screen moves (CLS 0). Then the contents
 * (sticky beside the text on desktop, a row on phones) with the side card, and a card per section.
 */
/** slot: App.tsx's #info-hero-x (null until App has it; it re-renders this page with it before paint). */
export default function InfoPage({ page, slot }: { page: InfoPageId; slot: HTMLElement | null }) {
  const lang = useLang();
  const site = useSite();
  const content = CONTENT[page];
  const [active, setActive] = useState(content.sections[0].id);
  // The sections arrive with the lazy chunk, after the browser has already tried the address' #anchor.
  useEffect(() => {
    if (location.hash.length < 2) return;
    let id = location.hash.slice(1);
    try { id = decodeURIComponent(id); } catch { /* malformed escape (/about#%E0%A4%A): use the raw text, a missing anchor just doesn't scroll */ }
    document.getElementById(id)?.scrollIntoView();
  }, [page]);
  // The contents mark the section being read (the one crossing the upper third of the window).
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) setActive(e.target.id); }, { rootMargin: '-110px 0px -60% 0px' });
    for (const s of content.sections) { const el = document.getElementById(s.id); if (el) io.observe(el); }
    return () => io.disconnect();
  }, [content]);

  const sum = (r?: Partial<Record<string, number>>) => (r ? Object.values(r).reduce<number>((a, b) => a + (b ?? 0), 0).toLocaleString(lang) : '—');
  const hero =
    page === 'about' ? (
      <div className="info-stats">
        {([[sum(site?.listings), STATS.prices], [SOURCE_NAMES.length, STATS.sources], [CATEGORY_LIST.length, STATS.cats], ['0 €', STATS.free]] as const).map(([v, k]) => (
          <div key={k.en}><strong className="disp num ui-grad-text">{v}</strong><span>{tr(lang, k)}</span></div>
        ))}
      </div>
    ) : page === 'privacy' ? (
      <p className="info-meta">{PRIVACY_META(lang)}</p>
    ) : page === 'terms' ? (
      <p className="info-meta">{TERMS_META(lang)}</p>
    ) : page === 'contact' ? (
      <ContactHero lang={lang} />
    ) : null;

  return (
    <>
      {hero && slot && createPortal(hero, slot)}
      <article className={`info-page info-page--${page}`}>
        <div className="info-with-contents">
          <aside className="info-aside">
            <nav className="info-contents" aria-label={tr(lang, ON_PAGE)}>
              <p className="info-contents-title">{tr(lang, ON_PAGE)}</p>
              {content.sections.map((s) => (
                <a key={s.id} href={`#${s.id}`} aria-current={active === s.id ? 'location' : undefined} onClick={() => setActive(s.id)} className="tap">
                  {tr(lang, s.heading)}
                </a>
              ))}
            </nav>
            {content.side && (
              <div className="info-side">
                <strong>{tr(lang, content.side.title)}</strong>
                <span>{tr(lang, content.side.text)}</span>
                <a href={content.side.href}>{tr(lang, content.side.link)}<ArrowRight aria-hidden="true" /></a>
              </div>
            )}
          </aside>
          <div className="info-body">
            {content.sections.map((s) => <Section key={s.id} s={s} lang={lang} page={page} />)}
          </div>
        </div>
      </article>
    </>
  );
}
