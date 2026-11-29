// Rule 2 of the V3 brief: performance shows only as "tier N at <resolution>", with a "?" that explains the scale.
import { tierOf, type Res } from '../engine/data/tiers';
import type { Text } from './i18n';
import { resLabel } from './tierWords';

export { resLabel, TIER_HELP, TIER_HELP_NAME, TIER_SOURCE } from './tierWords';

// always the {el, en} form, so callers and tests can read both languages
type Both = Exclude<Text, string>;

export function tierText(kind: 'gpu' | 'cpu', chip: string, res: Res, vram?: number): Both {
  const hit = tierOf(kind, chip, res, vram);
  if (!hit) {
    return kind === 'gpu'
      ? { el: "δεν έχουμε επίπεδο γι' αυτή την κάρτα", en: 'we have no tier for this card' }
      : { el: "δεν έχουμε επίπεδο γι' αυτόν τον επεξεργαστή", en: 'we have no tier for this CPU' };
  }
  if (kind === 'cpu') return { el: `επίπεδο ${hit.tier} στα παιχνίδια`, en: `tier ${hit.tier} in games` }; // Π-8: wording approved, owner to be re-asked
  const at = resLabel(res);
  if (!hit.borrowed) return { el: `επίπεδο ${hit.tier} σε ${at}`, en: `tier ${hit.tier} at ${at}` };
  const from = resLabel(hit.borrowed);
  return { el: `επίπεδο ${hit.tier} σε ${at} (εκτίμηση από τα ${from})`, en: `tier ${hit.tier} at ${at} (estimate from ${from})` };
}
