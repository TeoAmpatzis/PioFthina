// The site's one toast (src/lib/toast.ts): one at a time, Undo runs once, it goes away by itself.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { dismissToast, showToast, TOAST_MS, undoToast } from '../../src/lib/toast';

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
});
