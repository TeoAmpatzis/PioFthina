// Dev-only: the headline price block in its three states (decision 10) and the builds/search shape.
import type { BaseListing } from '../types';
import { headlinePrice } from '../lib/priceHeadline';
import { PriceBlock } from '../ui/PriceBlock';
import { Section, Spec } from './kit';

let n = 0;
const offer = (price: number, shipping: number | null): BaseListing => ({
  id: `skroutz:${++n}`, source: 'skroutz', title: `Card ${n}`, url: `https://example.test/${n}`, price, shopCount: 1,
  brand: 'NVIDIA', chip: 'RTX 5070', scrapedAt: '2026-11-17T10:00:00+00:00',
  shipping, total: shipping == null ? null : price + shipping, merchant: shipping == null ? null : 'Shop',
});

const total = headlinePrice([offer(520, 0), offer(506.02, 9)])!;
const free = headlinePrice([offer(499, 0)])!;
const plus = headlinePrice([offer(500, null), offer(506.02, 9), offer(512, 0)])!;
const plusOnly = headlinePrice([offer(500, null), offer(530, null)])!;

export function PriceBlockSection() {
  return (
    <Section id="priceblock" title={{ el: 'Μεγάλη τιμή', en: 'Headline price' }}>
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        <Spec label={{ el: 'Γνωστά μεταφορικά + έκπτωση', en: 'Known shipping + deal' }}><PriceBlock headline={total} dealPct={12} /></Spec>
        <Spec label={{ el: 'Δωρεάν μεταφορικά, md', en: 'Free shipping, md' }}><PriceBlock headline={free} size="md" /></Spec>
        <Spec label={{ el: 'Άγνωστα μεταφορικά, γνωστό ελάχιστο', en: 'Unknown shipping, known minimum' }}><PriceBlock headline={plus} /></Spec>
        <Spec label={{ el: 'Άγνωστα παντού', en: 'Unknown everywhere' }}><PriceBlock headline={plusOnly} /></Spec>
        <Spec label={{ el: 'Builds/search: + μεταφορικά', en: 'Builds/search: + shipping' }}><PriceBlock headline={{ amount: 1234.5, plus: true }} size="md" /></Spec>
        <Spec label={{ el: 'Builds/search: σύνολο', en: 'Builds/search: total' }}><PriceBlock headline={{ amount: 1234.5, plus: false }} size="md" /></Spec>
      </div>
    </Section>
  );
}
