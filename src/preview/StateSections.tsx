// Dev-only: the three data states (empty, error, gone) and the stale-source notice of a category.
import { DataState } from '../ui/DataState';
import { StaleNotice } from '../ui/nav';
import { Section, Spec } from './kit';

const staleIn = [{ source: 'skroutz' as const, cat: 'gpu' as const, category: { el: 'Κάρτες γραφικών', en: 'Graphics cards' }, updatedAt: new Date(Date.now() - 26 * 3_600_000).toISOString() }];

export function DataStatesSection() {
  return (
    <Section id="datastates" title={{ el: 'Καταστάσεις δεδομένων', en: 'Data states' }}>
      <div className="grid min-w-0 gap-6 md:grid-cols-3">
        <Spec label={{ el: 'Κενό', en: 'Empty' }}><DataState kind="empty" onAction={() => {}} /></Spec>
        <Spec label={{ el: 'Σφάλμα', en: 'Error' }}><DataState kind="error" onAction={() => {}} /></Spec>
        <Spec label={{ el: 'Δεν πωλείται πια', en: 'No longer sold' }}><DataState kind="gone" /></Spec>
      </div>
      <Spec label={{ el: 'Παλιά τιμή πηγής (GPU)', en: 'Stale source (GPU)' }}><StaleNotice staleIn={staleIn} cat="gpu" /></Spec>
    </Section>
  );
}
