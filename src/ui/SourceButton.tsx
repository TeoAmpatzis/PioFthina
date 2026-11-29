import { ExternalLink } from 'lucide-react';
import { useId } from 'react';
import { timeAgo } from '../lib/format';
import { tr, useLang } from '../lib/i18n';
import type { BaseListing } from '../types';
import { Button, LinkButton } from './Button';
import { isStale } from './PriceCell';
import { PRICE_AGE, seeOn } from './sourceStrings';

/** A shop link: new tab, no opener, no referrer (as the category page's offer links), not followed by search engines. */
export const SHOP_REL = 'nofollow noopener noreferrer';

/**
 * «Δες στο <πηγή>» with the age of the price under it (warning colour once stale). `url` null = the detail file has
 * not loaded yet: the same button, disabled, so nothing moves (CLS 0). The age is the link's description, not part
 * of its name.
 */
export function SourceButton({ listing, url, checked, primary = false }: { listing: BaseListing; url: string | null; checked: string | null; primary?: boolean }) {
  const lang = useLang();
  const ageId = useId();
  const label = seeOn(lang, listing.source);
  const common = { variant: primary ? ('primary' as const) : ('secondary' as const), icon: ExternalLink, className: 'min-h-11', 'aria-label': label, 'aria-describedby': ageId };
  return (
    <div className="inline-flex flex-col items-start gap-1">
      {url == null ? (
        <Button {...common} disabled aria-disabled="true">{label}</Button>
      ) : (
        <LinkButton {...common} href={url} target="_blank" rel={SHOP_REL}>{label}</LinkButton>
      )}
      <span id={ageId} className={`ui-num text-xs ${isStale(checked) ? 'font-medium text-warning-fg' : 'text-faint'}`}>
        {tr(lang, PRICE_AGE).replace('{t}', timeAgo(checked, lang))}
      </span>
    </div>
  );
}
