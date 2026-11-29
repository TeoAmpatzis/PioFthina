import { ChevronLeft, ChevronRight } from 'lucide-react';
import { tr, useLang } from '../lib/i18n';
import { pageList } from './Pagination';
import { UI } from './strings';

/**
 * Numbered pages, 1 … 4 5 6 … 20, with Previous / Next (phones: «Page 3 of 20» between the arrows).
 * Renders nothing for a single page. Styles: `.ui-pager*` in ui.css.
 */
export function PageNav({ page, pages, onPage }: { page: number; pages: number; onPage: (p: number) => void }) {
  const lang = useLang();
  if (pages < 2) return null;
  const num = (n: number) => n.toLocaleString(lang);
  return (
    <nav className="ui-pager" aria-label={tr(lang, UI.pages)}>
      <button type="button" className="ui-pager__step" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label={tr(lang, UI.prev)}>
        <ChevronLeft size={18} aria-hidden="true" />
        <span className="ui-pager__word">{tr(lang, UI.prev)}</span>
      </button>
      <ol className="ui-pager__list">
        {pageList(page, pages).map((n, i) =>
          n == null ? (
            <li key={`gap${i}`} className="ui-pager__gap" aria-hidden="true">…</li>
          ) : (
            <li key={n}>
              <button type="button" className={`ui-pager__n${n === page ? ' is-current' : ''}`} aria-current={n === page ? 'page' : undefined} aria-label={`${tr(lang, UI.page)} ${num(n)}`} onClick={() => onPage(n)}>
                {num(n)}
              </button>
            </li>
          ),
        )}
      </ol>
      <span className="ui-pager__of">{tr(lang, UI.page)} {num(page)} {tr(lang, UI.of)} {num(pages)}</span>
      <button type="button" className="ui-pager__step" disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label={tr(lang, UI.next)}>
        <span className="ui-pager__word">{tr(lang, UI.next)}</span>
        <ChevronRight size={18} aria-hidden="true" />
      </button>
    </nav>
  );
}
