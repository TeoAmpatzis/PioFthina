import type { PsuListing } from '../../types';
import type { AnyModel } from '../../lib/builderState';
import { tr, type Lang } from '../../lib/i18n';
import { psuText } from '../../lib/copyList';
import { psuPowerText } from '../../lib/psuPower';

/** The PSU picker card's specs (the part list, Review and Copy list use the same text, copyList.psuText) and what we know about its wattage. */
export default function PsuCard({ m, lang }: { m: AnyModel; lang: Lang }) {
  return (
    <span className="text-muted" data-card="psu">
      {psuText(m.cheapest as PsuListing, lang)}
      <span className="block" data-psu-power>{tr(lang, psuPowerText(m.key, m.cheapest as PsuListing))}</span>
    </span>
  );
}
