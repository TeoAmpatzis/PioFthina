import { useId, useState } from 'react';
import { tr, useLang, type Text } from '../lib/i18n';
import { SOURCES } from '../lib/sources';
import type { SourceName } from '../types';
import { Badge } from './Badge';
import { DEAL, DEAL_NAME } from './dealStrings';

type Props = { kind: 'confirmed' | 'alone'; pct: number } | { kind: 'declared'; pct: number; source: SourceName } | { kind: 'low' };

/**
 * «Επιβεβαιωμένη −12%» (success), «Δηλωμένη από το κατάστημα −10%» (info), «Χαμηλότερη που έχουμε καταγράψει» (brand): always words,
 * never colour alone. The help is the focusable badge's description (always in the DOM for screen readers, drawn on
 * hover and keyboard focus, hidden by Esc); the badge is not a control, so no 44 px target. `align="end"` anchors
 * the help to the badge's right edge (use it for badges at the right end of a row at 360 px). `short`: the name without the
 * percentage, for a card that shows the drop elsewhere (V4 deals board: «−35%» on the photo, «✓ Επιβεβαιωμένη» below).
 */
export function DealBadge(p: Props & { align?: 'start' | 'end'; short?: boolean }) {
  const lang = useLang();
  const id = useId();
  const [dismissed, setDismissed] = useState(false); // Esc hides the help (WCAG 1.4.13); leaving or refocusing brings it back
  const fill = (t: Text, v: Record<string, string>) => tr(lang, t).replace(/\{(\w+)\}/g, (_, k: string) => v[k] ?? '');
  if (p.kind === 'low') return <Badge tone="brand">{tr(lang, p.short ? DEAL.lowShort : DEAL.low)}</Badge>;
  const help = p.kind === 'declared' ? fill(DEAL.declaredHelp, { source: SOURCES[p.source].label }) : tr(lang, p.kind === 'alone' ? DEAL.aloneHelp : DEAL.confirmedHelp);
  const tone = p.kind === 'confirmed' ? 'success' : p.kind === 'alone' ? 'warning' : 'info';
  return (
    <span
      className="group relative inline-flex"
      onMouseLeave={() => setDismissed(false)}
      onBlur={() => setDismissed(false)}
      onFocus={() => setDismissed(false)}
      onKeyDown={(e) => e.key === 'Escape' && setDismissed(true)}
    >
      <span tabIndex={0} aria-describedby={id} className="inline-flex rounded-sm">
        <Badge tone={tone}>{p.short ? tr(lang, DEAL_NAME[p.kind]) : fill(DEAL[p.kind], { pct: String(Math.round(p.pct)) })}</Badge>
      </span>
      {/* pb-2 (not a margin) keeps the pointer over the tooltip's own box when it moves up to it: hoverable */}
      <span
        id={id}
        role="tooltip"
        data-dismissed={dismissed ? '' : undefined}
        className={`absolute bottom-full z-30 w-max max-w-64 pb-2 ${p.align === 'end' ? 'right-0' : 'left-0'} ${dismissed ? 'hidden' : 'hidden group-hover:block group-focus-within:block'}`}
      >
        <span className="ui-tooltip">{help}</span>
      </span>
    </span>
  );
}
