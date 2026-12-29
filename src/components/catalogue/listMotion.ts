// List motion (QA M5): after a filter, sort, "Clear" or histogram change the rows that stay glide to their new place, new
// ones fade in and the removed ones fade out as copies, so nothing is replaced in one frame and there is no gap.
// A class because getSnapshotBeforeUpdate is React's one look at the DOM before a change. It draws nothing.
import { Component, type RefObject } from 'react';
import { motionMs } from '../../ui/useLeave';

/** A box: `x`/`y` inside its parent, `top`/`bottom` in the window. */
export interface At {
  x: number;
  y: number;
  top: number;
  bottom: number;
}

const seen = (at: At, height: number) => at.bottom > 0 && at.top < height;

/** What an element on the page after a change does: fade in, glide by [dx, dy] from where it was, or nothing. */
export function motionOf(from: At | undefined, to: At, height: number): 'none' | 'fade' | [number, number] {
  if (!seen(to, height)) return 'none';
  if (!from || !seen(from, height)) return 'fade';
  const dx = from.x - to.x;
  const dy = from.y - to.y;
  return Math.abs(dx) < 1 && Math.abs(dy) < 1 ? 'none' : [dx, dy];
}

// The results column's blocks (not the phone's sticky bar) and the list's own rows.
const ITEMS = ':scope > :not(.cv-xbar, .cv-ghost), :scope > ul > li:not(.cv-ghost), :scope > table > tbody > tr:not(.cv-ghost)';

interface Box extends At {
  width: number;
  height: number;
  opacity: string;
  parent: HTMLElement;
  /** A table row's cell widths: its copy is out of the table's flow and would lose its columns. */
  cells: number[];
}
function measure(el: Element): Box {
  const r = el.getBoundingClientRect();
  const parent = el.parentElement!;
  const p = parent.getBoundingClientRect();
  return { x: r.left - p.left, y: r.top - p.top, top: r.top, bottom: r.bottom, width: r.width, height: r.height, opacity: getComputedStyle(el).opacity, parent, cells: el.tagName === 'TR' ? [...el.children].map((c) => c.getBoundingClientRect().width) : [] };
}
const easing = (token: '--ease-out' | '--ease-in') => getComputedStyle(document.documentElement).getPropertyValue(token).trim() || 'ease';

interface Props {
  root: RefObject<HTMLElement>;
  /** A new array = the list changed. */
  rows: unknown;
  /** Cards, list or table: a change by itself (a resize) is not a list change. */
  view?: string;
  /** The page shown and the visitor's own cards / table choice (QA M7, M6): when one changes the new list fades in whole. */
  page?: number;
  picked?: string | null;
  /** Which elements move, when the rows are not a category's results (keeps `.cv-ghost` out of it). */
  items?: string;
}
interface Snapshot {
  items: Map<HTMLElement, Box>;
  focus: Element | null;
}

export class ListMotion extends Component<Props> {
  private glides: Animation[] = [];

  getSnapshotBeforeUpdate(prev: Props): Snapshot | null {
    const root = this.props.root.current;
    if (!root || prev.rows === this.props.rows || prev.view !== this.props.view || prev.page !== this.props.page) return null;
    // Measured with any glide still running, so a second click carries on from where things are.
    const items = new Map([...root.querySelectorAll<HTMLElement>(this.props.items ?? ITEMS)].map((el) => [el, measure(el)]));
    return { items, focus: root.contains(document.activeElement) ? document.activeElement : null };
  }

  componentDidUpdate(prev: Props, __: unknown, before: Snapshot | null) {
    const root = this.props.root.current;
    if (root && (prev.page !== this.props.page || prev.picked !== this.props.picked)) {
      // The whole list, not its rows: after a page change the scroll has not moved yet, so no row counts as seen.
      const duration = motionMs('--motion-base');
      if (duration) root.querySelectorAll(':scope > ul, :scope > table').forEach((list) => list.animate([{ opacity: 0.2, offset: 0 }], { duration, easing: easing('--ease-out') }));
    }
    if (!before || !root) return;
    // A removed chip or "Clear" had the focus: it goes to the chips that are left, else to the results.
    if (before.focus && !before.focus.isConnected) {
      const next = root.querySelector<HTMLElement>(':scope > .cv-active:not(.cv-ghost) button') ?? root;
      if (next === root) root.tabIndex = -1;
      next.focus({ preventScroll: true });
    }
    this.glides.splice(0).forEach((a) => a.cancel());
    const duration = motionMs('--motion-base');
    if (!duration) return; // reduced motion: the tokens are 0
    const out = easing('--ease-out');
    const height = window.innerHeight;
    const after = [...root.querySelectorAll<HTMLElement>(this.props.items ?? ITEMS)].map((el) => [el, measure(el)] as const);
    const fresh = new Set<Element>();
    for (const [el, to] of after) {
      const from = before.items.get(el);
      if (!from) fresh.add(el);
      if (fresh.has(to.parent)) continue; // it fades with its new list
      const move = motionOf(from, to, height);
      if (move === 'fade') el.animate([{ opacity: 0.2, offset: 0 }], { duration, easing: out });
      else if (move !== 'none') this.glides.push(el.animate([{ transform: `translate(${move[0]}px, ${move[1]}px)`, offset: 0 }], { duration, easing: out }));
    }
    for (const [el, at] of before.items) {
      if (el.isConnected || !at.parent.isConnected || !seen(at, height)) continue;
      const ghost = el.cloneNode(true) as HTMLElement;
      // A picture only: out of reach of the pointer, the keyboard, screen readers and the page's own selectors.
      for (const node of [ghost, ...ghost.querySelectorAll('*')]) for (const name of ['id', 'data-product-key', 'data-product-link']) node.removeAttribute(name);
      ghost.classList.add('cv-ghost');
      ghost.setAttribute('inert', '');
      ghost.setAttribute('aria-hidden', 'true');
      Object.assign(ghost.style, { position: 'absolute', left: `${at.x}px`, top: `${at.y}px`, width: `${at.width}px`, height: `${at.height}px`, margin: '0', pointerEvents: 'none' });
      at.cells.forEach((w, i) => ((ghost.children[i] as HTMLElement).style.flex = `0 0 ${w}px`));
      at.parent.appendChild(ghost);
      const leave = ghost.animate([{ opacity: at.opacity }, { opacity: 0 }], { duration: motionMs('--motion-fast'), easing: easing('--ease-in'), fill: 'forwards' });
      leave.onfinish = leave.oncancel = () => ghost.remove();
    }
  }

  render() {
    return null;
  }
}
