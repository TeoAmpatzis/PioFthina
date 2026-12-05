import { X } from 'lucide-react';
import type { BaseListing } from '../types';
import { formatPrice, type Filters } from '../lib/data';
import { clearedFilters, defaultFilters, extraValues } from '../lib/filtering';
import { groupName, segmentOptions, type CategoryConfig } from '../lib/categories';
import { T, tr, useLang, type Text } from '../lib/i18n';
import { SOURCES } from '../lib/sources';
import { RANGE_FIELDS } from '../lib/catalogueFilters';
import { UI } from '../ui/strings';
import { CV } from './catalogue/strings';

interface Props<L extends BaseListing> {
  cfg: CategoryConfig<L>;
  filters: Filters;
  onChange: (f: Filters) => void;
  options: Record<string, { value: string; label: Text }[]>;
}

/** The active filters as removable chips above the results (V4: one per value), plus "Clear all". Empty when nothing is set. */
export default function ActiveFilters<L extends BaseListing>({ cfg, filters: f, onChange, options }: Props<L>) {
  const lang = useLang();
  const t = (x: Text) => tr(lang, x);
  const d = defaultFilters(cfg.groups, f.pick);
  const chips: { id: string; label: string; clear: Partial<Filters> }[] = [];

  if (f.query.trim()) chips.push({ id: 'q', label: `“${f.query.trim()}”`, clear: { query: '' } });
  if (f.groups.length !== d.groups.length)
    for (const g of f.groups.length ? f.groups : ['—'])
      chips.push({ id: `g-${g}`, label: g === '—' ? `${t(cfg.groupLabel)}: —` : groupName(g, lang), clear: { groups: f.groups.length ? f.groups.filter((x) => x !== g) : d.groups } });
  const segment = segmentOptions(cfg).find((s) => s.value === f.segment);
  if (f.segment !== d.segment && segment)
    chips.push({
      id: 'segment',
      label: `${t(T.segment)}: ${t(segment.label)}`,
      clear: { segment: d.segment },
    });
  if (f.saleOnly)
    chips.push({
      id: 'sale',
      label: t(T.saleOnly),
      clear: { saleOnly: false },
    });
  if (f.lowOnly)
    chips.push({
      id: 'low',
      label: t(UI.catalogueFamilyLow),
      clear: { lowOnly: false },
    });
  for (const [on, id, label] of [[f.declared, 'declared', CV.declared], [f.ship, 'ship', CV.ship], [f.two, 'two', CV.two]] as const)
    if (on) chips.push({ id, label: t(label), clear: { [id]: false } });
  if (f.sources.length !== d.sources.length)
    for (const s of f.sources) chips.push({ id: `s-${s}`, label: SOURCES[s].label, clear: { sources: f.sources.filter((x) => x !== s) } });
  for (const x of cfg.extraFilters) {
    const values = extraValues(f.extra[x.key]);
    for (const v of values) {
      const opt = options[x.key]?.find((o) => o.value === v);
      const name = opt ? t(opt.label) : x.legacy?.(v) ? t(x.legacy(v)!) : v;
      chips.push({
        id: `x-${x.key}-${v}`,
        // A bare value ("16GB", "Tray") says what it is only with its heading; a quick chip's model name says it alone.
        label: x.hidden && opt ? name : `${t(x.label)}: ${name}`,
        clear: { extra: { ...f.extra, [x.key]: values.filter((y) => y !== v).join(',') } },
      });
    }
  }
  if (f.maxPrice != null)
    chips.push({
      id: 'max',
      label: `≤ ${formatPrice(f.maxPrice, lang)}`,
      clear: { maxPrice: null },
    });
  if (f.minPrice != null && f.minPrice > 0)
    chips.push({
      id: 'min',
      label: `≥ ${formatPrice(f.minPrice, lang)}`,
      clear: { minPrice: null },
    });
  const range = RANGE_FIELDS[cfg.id as keyof typeof RANGE_FIELDS];
  if (range && (f.numericMin != null || f.numericMax != null))
    chips.push({
      id: 'range',
      label: `${t(range.label)}: ${f.numericMin ?? '—'}–${f.numericMax ?? '—'}`,
      clear: { numericMin: null, numericMax: null, includeUnknown: true },
    });

  if (!chips.length) return null;
  return (
    <div className="cv-active" role="group" aria-label={t(T.activeFilters)}>
      <span className="cv-active__label">{t(CV.active)}</span>
      {chips.map((c) => (
        <button
          key={c.id}
          type="button"
          onClick={() => onChange({ ...f, ...c.clear, page: 1 })}
          title={t(T.removeFilter)}
          className="cv-pill"
        >
          {c.label}
          <X className="h-3.5 w-3.5" aria-label={t(T.removeFilter)} />
        </button>
      ))}
      <button
        type="button"
        onClick={() => onChange({ ...clearedFilters(f, cfg.groups, true), page: 1 })}
        className="cv-clear"
      >
        {t(T.clearAll)}
      </button>
    </div>
  );
}
