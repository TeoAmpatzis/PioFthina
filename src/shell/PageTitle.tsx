import { tr, useLang, type Text } from '../lib/i18n';
import { Breadcrumbs, type Crumb } from '../ui/nav';

/**
 * Every page's top: where it is (breadcrumbs: UX-03), its title and one line about it. `grad`: the last word in the brand gradient (V3).
 * `meta`: a line under the title that can arrive later (its room is kept); the subtitle paints with the first script and stays the
 * largest text a phone paints first (Lighthouse LCP), so a row painted after the data never becomes it.
 */
export function PageTitle({ crumbs, title, subtitle, meta, compact = false, grad = false }: { crumbs?: Crumb[]; title: Text; subtitle?: Text; meta?: Text; compact?: boolean; grad?: boolean }) {
  const lang = useLang();
  const text = tr(lang, title);
  const cut = grad ? text.lastIndexOf(' ') + 1 : text.length;
  return (
    <div className={`${compact ? 'mb-4' : 'mb-6'} flex flex-col gap-2`}>
      {crumbs && <Breadcrumbs items={crumbs} />}
      <h1 className={`text-2xl font-semibold tracking-tight${compact ? '' : ' sm:text-3xl'}`}>
        {text.slice(0, cut)}
        {grad && <span className="ui-grad-text">{text.slice(cut)}</span>}
      </h1>
      {meta && <p className="text-sm text-muted">{tr(lang, meta)}</p>}
      {subtitle && <p className="text-sm text-muted">{tr(lang, subtitle)}</p>}
    </div>
  );
}
