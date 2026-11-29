// Dev-only: «επίπεδο N σε <ανάλυση>» with its «;» explainer (rule 2).
import { TierLabel } from '../ui/TierLabel';
import { Section, Spec } from './kit';

export function TierLabelSection() {
  return (
    <Section id="tier" title={{ el: 'Επίπεδο απόδοσης', en: 'Performance tier' }}>
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        <Spec label={{ el: 'Κάρτα, μετρημένο', en: 'Card, measured' }}><TierLabel kind="gpu" chip="RTX 5080" res="1440p" vram={16} /></Spec>
        <Spec label={{ el: 'Κάρτα, 4K', en: 'Card, 4K' }}><TierLabel kind="gpu" chip="RX 9070 XT" res="4k" vram={16} /></Spec>
        <Spec label={{ el: 'Κάρτα, εκτίμηση', en: 'Card, estimate' }}><TierLabel kind="gpu" chip="RTX 5070" res="1080p" vram={12} /></Spec>
        <Spec label={{ el: 'Κάρτα χωρίς επίπεδο', en: 'Card with no tier' }}><TierLabel kind="gpu" chip="GT 710" res="1080p" vram={2} /></Spec>
        <Spec label={{ el: 'Επεξεργαστής', en: 'CPU' }}><TierLabel kind="cpu" chip="Ryzen 7 9800X3D" res="1440p" /></Spec>
      </div>
    </Section>
  );
}
