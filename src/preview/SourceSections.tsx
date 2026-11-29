// Dev-only: «Δες στο <πηγή>» with the price age: normal, primary, stale, disabled.
import type { BaseListing } from '../types';
import { SourceButton } from '../ui/SourceButton';
import { Section, Spec } from './kit';

const listing = { id: 'skroutz:1', source: 'skroutz' } as BaseListing;
const ago = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();
const url = 'https://example.test/product';

export function SourceButtonSection() {
  return (
    <Section id="source" title={{ el: 'Κουμπί πηγής', en: 'Source button' }}>
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <Spec label={{ el: 'Κανονικό', en: 'Normal' }}><SourceButton listing={listing} url={url} checked={ago(2)} /></Spec>
        <Spec label={{ el: 'Κύριο', en: 'Primary' }}><SourceButton listing={listing} url={url} checked={ago(5)} primary /></Spec>
        <Spec label={{ el: 'Παλιά τιμή (>24 ώρες)', en: 'Stale price (>24 h)' }}><SourceButton listing={listing} url={url} checked={ago(30)} /></Spec>
        <Spec label={{ el: 'Δεν έχει φορτώσει (url null)', en: 'Not loaded (url null)' }}><SourceButton listing={listing} url={null} checked={ago(2)} primary /></Spec>
      </div>
    </Section>
  );
}
