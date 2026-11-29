// The one message line of the site ("Αφαιρέθηκε · Αναίρεση"): any lazy part calls `showToast`, the host in App.tsx shows it.
// One toast at a time; a new one replaces the old. `undo` runs only on the button and only once.
import { useSyncExternalStore } from 'react';
import type { Text } from './i18n';

export interface ToastMsg {
  id: number;
  text: Text;
  undo?: () => void;
}

/** Long enough to read and to reach Undo, short enough not to stay on the next action. */
export const TOAST_MS = 8000;

let current: ToastMsg | null = null;
let nextId = 0;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function dismissToast() {
  clearTimeout(timer);
  if (current) {
    current = null;
    emit();
  }
}

export function showToast(text: Text, undo?: () => void) {
  clearTimeout(timer);
  current = { id: ++nextId, text, undo };
  timer = setTimeout(dismissToast, TOAST_MS);
  emit();
}

/** The button: runs the toast's undo once and closes it. */
export function undoToast() {
  const t = current;
  dismissToast();
  t?.undo?.();
}

export const useToast = (): ToastMsg | null =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    () => current,
    () => null,
  );
