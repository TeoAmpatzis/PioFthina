import { useEffect, useState } from 'react';
import type { BuilderState } from '../../lib/builderState';
import { partsLoading } from '../../lib/builderEngine';
import { lineTitle, shopName } from '../../lib/copyList';
import { formatPrice } from '../../lib/format';
import { T, tr, type Lang } from '../../lib/i18n';
import { loadManifest, sourceUpdatedAt } from '../../lib/manifest';
import type { Manifest } from '../../types';
import { SourceButton } from '../../ui/SourceButton';
import { BUILDER as B, fill } from '../../ui/builderStrings';

/** Shipping belongs to the exact selected offer. Never infer a combined shop basket from source listings. */
export default function PurchaseSummary({ state, lang }: { state: BuilderState; lang: Lang }) {
  const t = (x: { el: string; en: string }) => tr(lang, x);
  // The age is the shop source's last read (the one freshness rule), not the deploy time.
  const [manifest, setManifest] = useState<Manifest | null>(null);
  useEffect(() => {
    let live = true;
    loadManifest().then((m) => live && setManifest(m), () => {});
    return () => { live = false; };
  }, []);
  const lines = state.resolvedLines.filter((r) => r.displayModel !== null);
  // Folded (V4 board: the total card's source line says where; the per-part shop buttons open from here).
  return <details className="bld-card builder-purchase" data-purchase-summary>
    <summary className="tap"><h2>{t(B.buyTitle)}</h2></summary>
    <p className="text-xs text-muted">{t(B.buyHint)}</p>
    <ul className="divide-y divide-line">
      {lines.map((r) => <li key={r.line} className="flex flex-col gap-2 py-3 text-sm">
        <p className="font-medium [overflow-wrap:anywhere]">{lineTitle(r, lang)}</p>
        <div className="flex flex-wrap justify-between gap-2"><span className="text-muted">{shopName(r)}</span><span className="ui-num font-semibold">{formatPrice(r.total, lang)}</span></div>
        <p className="text-xs text-muted">{r.offer.ship != null ? fill(t(B.buyShip), { price: formatPrice(r.offer.ship, lang) }) : t(B.buyShipUnknown)}</p>
        {/* The link waits for the steps' extra file (shop URLs): a disabled button of the same size meanwhile (CLS 0). */}
        <SourceButton listing={r.offer} url={r.offer.url || null} checked={manifest ? sourceUpdatedAt(manifest, r.offer.source) : null} />
      </li>)}
    </ul>
    {!lines.length && <p className="text-sm text-muted">{t(partsLoading(state) ? T.loading : B.buyNone)}</p>}
    <p className="border-t border-line pt-3 text-xs text-muted">{t(B.buyFoot)}</p>
  </details>;
}
