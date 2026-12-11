// The site's one toast (src/lib/toast.ts): one at a time, Undo runs once, it goes away by itself.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { dismissToast, holdToast, isTyping, releaseToast, showToast, TOAST_MS, TOAST_OUT_MS, undoToast } from '../../src/lib/toast';

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  dismissToast();
  vi.useRealTimers();
});

describe('toast', () => {
  it('Undo runs the action once and closes the toast', () => {
    const undo = vi.fn();
    showToast({ el: 'Αφαιρέθηκε', en: 'Removed' }, undo);
    undoToast();
    undoToast();
    expect(undo).toHaveBeenCalledTimes(1);
  });
  it('a new toast replaces the old one: the old Undo is gone', () => {
    const first = vi.fn();
    const second = vi.fn();
    showToast({ el: 'α', en: 'a' }, first);
    showToast({ el: 'β', en: 'b' }, second);
    undoToast();
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });
  it('it goes away by itself after TOAST_MS, and then Undo does nothing', () => {
    const undo = vi.fn();
    showToast({ el: 'α', en: 'a' }, undo);
    vi.advanceTimersByTime(TOAST_MS + 1);
    undoToast();
    expect(undo).not.toHaveBeenCalled();
  });
  it('stays at least 10 s', () => {
    expect(TOAST_MS).toBeGreaterThanOrEqual(10_000);
  });
  it('while the focus is in it the time stops; after it leaves it has at least 4 s left', () => {
    const undo = vi.fn();
    showToast({ el: 'α', en: 'a' }, undo);
    vi.advanceTimersByTime(TOAST_MS - 1000);
    holdToast();
    vi.advanceTimersByTime(60_000);
    releaseToast();
    vi.advanceTimersByTime(3900);
    undoToast(); // still there
    expect(undo).toHaveBeenCalledTimes(1);
  });
  it('a repeated focus (Undo → ✕ inside the toast) needs only one blur to let it go', () => {
    const undo = vi.fn();
    showToast({ el: 'α', en: 'a' }, undo);
    holdToast();
    holdToast();
    releaseToast();
    vi.advanceTimersByTime(TOAST_MS + 1);
    undoToast();
    expect(undo).not.toHaveBeenCalled();
  });
  it('a closing toast (exit animation) does nothing, and a new toast during it works at once', () => {
    const first = vi.fn();
    const second = vi.fn();
    showToast({ el: 'α', en: 'a' }, first);
    dismissToast(); // leaving for TOAST_OUT_MS
    undoToast();
    expect(first).not.toHaveBeenCalled();
    showToast({ el: 'β', en: 'b' }, second);
    vi.advanceTimersByTime(TOAST_OUT_MS + 1); // the old exit timer must not remove the new toast
    undoToast();
    expect(second).toHaveBeenCalledTimes(1);
  });
  it('after the focus leaves it does go away', () => {
    const undo = vi.fn();
    showToast({ el: 'α', en: 'a' }, undo);
    holdToast();
    releaseToast();
    vi.advanceTimersByTime(TOAST_MS + 1);
    undoToast();
    expect(undo).not.toHaveBeenCalled();
  });
});

describe('Ctrl/Cmd+Z stays with the field it is typed in', () => {
  it.each(['INPUT', 'TEXTAREA', 'SELECT'])('%s', (tagName) => expect(isTyping({ tagName } as unknown as EventTarget)).toBe(true));
  it('contenteditable', () => expect(isTyping({ tagName: 'DIV', isContentEditable: true } as unknown as EventTarget)).toBe(true));
  it('a button, the body and nothing are not typing', () => {
    expect(isTyping({ tagName: 'BUTTON', isContentEditable: false } as unknown as EventTarget)).toBe(false);
    expect(isTyping({ tagName: 'BODY' } as unknown as EventTarget)).toBe(false);
    expect(isTyping(null)).toBe(false);
  });
});
