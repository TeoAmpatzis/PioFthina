// A product page's full specs (R2 redesign; rows from ui/specGroups.ts): the stated numbers first as highlight chips,
// then one card per group (general, dimensions, power, connections) with its icon, a collapsible body (<details>, open
// by default) and label | value rows in one column grid, so two pages read alike side by side; yes / no values as ✓ / ✕
// marks. A value the data does not state has no row (never a "—"), an empty group no card. Where each value came from
// (shop or maker) is not in the data, so no per-value source is shown.
import { Check, ChevronDown, Info, Plug, Ruler, X, Zap, type LucideIcon } from 'lucide-react';
import { useMemo } from 'react';
import { tr, useLang, type Text } from '../../lib/i18n';
import type { BaseListing, Category } from '../../types';
import { specGroups, type SpecGroupId } from '../../ui/specGroups';
import { UI } from '../../ui/strings';
import { MORE } from './productMoreStrings';

const TITLE: Record<SpecGroupId, Text> = {
  general: UI.specGeneral,
  dimensions: UI.specDimensions,
  power: UI.specPower,
  connections: UI.specConnections,
};
const ICON: Record<SpecGroupId, LucideIcon> = { general: Info, dimensions: Ruler, power: Zap, connections: Plug };
const YES = new Set(['Ναι', 'Yes']);
const NO = new Set(['Όχι', 'No']);
/** At most this many highlight chips: the first rows (in group order) whose value holds a number. */
const HIGHLIGHTS = 4;

export function SpecGroups({ cat, listings, estimate }: { cat: Category; listings: BaseListing[]; estimate?: { min: number; max: number } }) {
  const lang = useLang();
  const groups = useMemo(() => specGroups(cat, listings, lang, estimate), [cat, listings, lang, estimate]);
  if (groups.length === 0) return null;
  const highlights = groups
    .flatMap((g) => g.items)
    .filter((i) => !i.tag && /\d/.test(i.value))
    .slice(0, HIGHLIGHTS);
  return (
    <section aria-label={tr(lang, UI.specsTitle)} data-spec-groups className="product-specs">
      <div className="product-sec-head">
        <h2 className="disp product-h2">{tr(lang, UI.specsTitle)}</h2>
        <p className="product-sub">{tr(lang, MORE.specsSub)}</p>
      </div>
      {highlights.length > 1 && (
        <ul className="product-spec-hl" aria-label={tr(lang, UI.keySpecs)}>
          {highlights.map((i) => (
            <li key={i.label}>
              <span className="product-spec-hl-k">{i.label}</span>
              <span className="disp num product-spec-hl-v">{i.value}</span>
            </li>
          ))}
        </ul>
      )}
      <div className="product-spec-grid">
        {groups.map((g) => {
          const Icon = ICON[g.id];
          return (
            <details key={g.id} open data-spec-group={g.id} className="product-spec-group">
              <summary>
                <span className="product-spec-ico" aria-hidden="true">
                  <Icon className="size-4" />
                </span>
                <span className="product-spec-gt">{tr(lang, TITLE[g.id])}</span>
                <span className="num product-spec-n">{g.items.length}</span>
                <ChevronDown className="product-spec-chev size-4" aria-hidden="true" />
              </summary>
              <dl className="product-spec-rows">
                {g.items.map((i) => (
                  <div key={i.label} className="product-spec-row">
                    <dt>{i.label}</dt>
                    <dd className="num">
                      {YES.has(i.value) ? (
                        <span className="product-spec-yn" data-yes>
                          <Check className="size-3.5" aria-hidden="true" />
                          {i.value}
                        </span>
                      ) : NO.has(i.value) ? (
                        <span className="product-spec-yn">
                          <X className="size-3.5" aria-hidden="true" />
                          {i.value}
                        </span>
                      ) : (
                        i.value
                      )}
                      {i.tag && (
                        <span data-spec-tag className="product-spec-tag">
                          {i.tag}
                        </span>
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
            </details>
          );
        })}
      </div>
    </section>
  );
}
