// "Found a mistake?" (step 4, task 9; part 8): a mailto link to the site's mailbox; the subject names the model and
// the page's address so the report can be checked at once. Look = the board's quiet link under the price card (Product.dc.html).
import { TriangleAlert } from 'lucide-react';
import { tr, useLang } from '../../lib/i18n';
import { usePath } from '../../lib/router';
import { CONTACT_EMAIL } from '../../lib/site';
import { UI } from '../../ui/strings';

/** mailto:<site mailbox>?subject=<model name> — <page URL>, URL-encoded. */
export const reportHref = (name: string, url: string) => `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(`${name} — ${url}`)}`;

export function ReportError({ name }: { name: string }) {
  const lang = useLang();
  usePath(); // re-renders when the address changes, so the rendered link follows it
  // The address at the moment of use (filters and redirects change it without a render): refreshed on hover, focus and click.
  const refresh = (e: { currentTarget: HTMLAnchorElement }) => {
    e.currentTarget.href = reportHref(name, location.origin + location.pathname);
  };
  return (
    <a
      href={reportHref(name, location.origin + location.pathname)}
      onPointerEnter={refresh}
      onFocus={refresh}
      onClick={refresh}
      data-report-error
      className="product-report-link tap"
    >
      <TriangleAlert size={14} strokeWidth={2.2} aria-hidden="true" />
      {tr(lang, UI.reportError)}
    </a>
  );
}
