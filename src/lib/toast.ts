// The one message line of the site ("Αφαιρέθηκε · Αναίρεση"): any lazy part calls `showToast`, the host in App.tsx shows it.
// One toast at a time; a new one replaces the old. `undo` runs only on the button and only once.
import { useSyncExternalStore } from 'react';
import type { Text } from './i18n';

export interface ToastMsg {
  id: number;
  text: Text;
  undo?: () => void;
  /** Closed: still on screen for its exit animation (TOAST_OUT_MS), no longer usable. */
  leaving?: boolean;
}

/** Long enough to read and to reach Undo, short enough not to stay on the next action. */
export const TOAST_MS = 10_000;
/** What is left of the time after the focus leaves the toast: never less than this. */
const MIN_LEFT_MS = 4000;
/** The exit animation (`ui-leave-toast`, --motion-base 180 ms; 0 with reduced motion, then it simply waits hidden). */
export const TOAST_OUT_MS = 180;

let current: ToastMsg | null = null;
let nextId = 0;
let timer: ReturnType<typeof setTimeout> | undefined;
let outTimer: ReturnType<typeof setTimeout> | undefined;
let shownAt = 0;
let left = TOAST_MS;
/** Keyboard focus is inside the toast: the time stops. A boolean, not a count: moving the focus inside the toast needs only one blur to let it go. */
let held = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function dismissToast() {
  clearTimeout(timer);
  if (!current || current.leaving) return;
  current = { ...current, leaving: true };
  emit();
  outTimer = setTimeout(() => {
    current = null;
    emit();
  }, TOAST_OUT_MS);
}

export function showToast(text: Text, undo?: () => void) {
  clearTimeout(timer);
  clearTimeout(outTimer);
  current = { id: ++nextId, text, undo };
  shownAt = Date.now();
  left = TOAST_MS;
  held = false;
  timer = setTimeout(dismissToast, TOAST_MS);
  emit();
}

/** The keyboard focus is in the toast: it stays until the focus leaves. The pointer does not hold it (a cursor parked
 *  where the toast appears kept it on screen for good); a pointer user has the full time, the button and Ctrl/Cmd+Z. */
export function holdToast() {
  if (!current || current.leaving || held) return;
  held = true;
  clearTimeout(timer);
  left = Math.max(left - (Date.now() - shownAt), MIN_LEFT_MS);
}

export function releaseToast() {
  if (!current || current.leaving || !held) return;
  held = false;
  shownAt = Date.now();
  timer = setTimeout(dismissToast, left);
}

/** The button: runs the toast's undo once and closes it. */
export function undoToast() {
  const t = current;
  if (!t || t.leaving) return;
  dismissToast();
  t.undo?.();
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
