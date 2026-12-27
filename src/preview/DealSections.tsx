// Dev-only: the three deal badges, alone and together (confirmed + all-time low).
import { DealBadge } from '../ui/DealBadges';
import { Section, Spec } from './kit';

export function DealBadgesSection() {
  return (
    <Section id="badges" title={{ el: 'Σήματα προσφορών', en: 'Deal badges' }}>
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <Spec label={{ el: 'Επιβεβαιωμένη', en: 'Confirmed' }}><DealBadge kind="confirmed" pct={12} /></Spec>
        <Spec label={{ el: 'Δηλωμένη από το κατάστημα', en: 'Declared by the shop' }}><DealBadge kind="declared" pct={10} source="skroutz" /></Spec>
        <Spec label={{ el: 'Χαμηλότερη που έχουμε καταγράψει', en: 'Lowest we have recorded' }}><DealBadge kind="low" /></Spec>
        <Spec label={{ el: 'Επιβεβαιωμένη και ιστορικά χαμηλή', en: 'Confirmed and all-time low' }}>
          <div className="flex flex-wrap gap-2"><DealBadge kind="confirmed" pct={12} /><DealBadge kind="low" /></div>
        </Spec>
      </div>
    </Section>
  );
}
