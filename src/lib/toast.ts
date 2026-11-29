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
export const TOAST_MS = 10_000;
/** What is left of the time after the pointer or the focus leaves the toast: never less than this. */
const MIN_LEFT_MS = 4000;

let current: ToastMsg | null = null;
let nextId = 0;
let timer: ReturnType<typeof setTimeout> | undefined;
let shownAt = 0;
let left = TOAST_MS;
/** Pointer and focus on the toast (each counts once): the time runs only at 0. */
let holds = 0;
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
  shownAt = Date.now();
  left = TOAST_MS;
  holds = 0;
  timer = setTimeout(dismissToast, TOAST_MS);
  emit();
}

/** The pointer or the keyboard focus is on the toast: it stays until they leave. */
export function holdToast() {
  if (!current || holds++ > 0) return;
  clearTimeout(timer);
  left = Math.max(left - (Date.now() - shownAt), MIN_LEFT_MS);
}

export function releaseToast() {
  if (!current || holds === 0 || --holds > 0) return;
  shownAt = Date.now();
  timer = setTimeout(dismissToast, left);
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

/** Keyboard focus is in a place where Ctrl/Cmd+Z belongs to the field: input, textarea, select or contenteditable. */
export const isTyping = (t: EventTarget | null): boolean => {
  const e = t as { tagName?: string; isContentEditable?: boolean } | null;
  return !!e && (e.isContentEditable === true || /^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName ?? ''));
};
