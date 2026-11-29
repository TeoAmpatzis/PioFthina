// The list's tier line (V4 R2): the shared TierLabel, or a quiet «—» for a chip without a tier, so the list does not
// repeat «we have no tier for this card» on every untiered row (the product page keeps the sentence).
// Own lazy chunk with the benchmark table, as TierLabel was (CLS 0: its line keeps its room).
import { tierOf, type Res } from '../../engine/data/tiers';
import { TierLabel } from '../../ui/TierLabel';

export default function CatalogueTier({ kind, chip, res, vram }: { kind: 'gpu' | 'cpu'; chip: string; res: Res; vram?: number }) {
  if (!tierOf(kind, chip, res, vram)) return <span className="text-faint">—</span>;
  return <TierLabel kind={kind} chip={chip} res={res} vram={vram} />;
}
