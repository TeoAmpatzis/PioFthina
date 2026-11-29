// Flow bars (the builder's summary, later the product's sticky price and the guide's bar) own the bottom of a phone
// screen: the bottom navigation bar steps aside while one is shown. A bar calls useFlowBar(id) while it is mounted;
// App asks useFlowBarShown(id). A counter per id (not a Set): two instances of one bar can overlap.
import { useEffect, useSyncExternalStore } from 'react';

export type FlowBarId = 'summary' | 'price' | 'guide';

const counts: Record<FlowBarId, number> = { summary: 0, price: 0, guide: 0 };
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function useFlowBar(id: FlowBarId): void {
  useEffect(() => {
    counts[id]++;
    emit();
    return () => {
      counts[id]--;
      emit();
    };
  }, [id]);
}

export function useFlowBarShown(id: FlowBarId): boolean {
  return useSyncExternalStore(
    (onChange) => {
      listeners.add(onChange);
      return () => listeners.delete(onChange);
    },
    () => counts[id] > 0,
  );
}
