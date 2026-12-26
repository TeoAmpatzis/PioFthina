// The guide's Next / Back motion on the live page (not a View Transition: captured elements take no clicks, and a
// quick second «Συνέχεια» must not be lost). The new question slides in from the side it comes from, the one left
// behind slides out as an inert copy over it, and what stands below glides from its old place to its new one.
import { useLayoutEffect, useRef } from 'react';
import { motionMs } from '../../ui/useLeave';

const ORDER = ['intro', 'what', 'part', 'use', 'res', 'budget', 'results'];
/** 1 = forward (in from the right), -1 = back (in from the left). */
export const stepDirection = (from: string, to: string): 1 | -1 => (ORDER.indexOf(to) < ORDER.indexOf(from) ? -1 : 1);

const SHIFT = 20; // px (spec: 16–24)

/** The leaving copy must not answer to ids, radio groups, tests, clicks or screen readers. */
function silence(el: HTMLElement) {
  for (const n of [el, ...el.querySelectorAll('*')]) {
    for (const { name } of [...n.attributes]) if (name === 'id' || name === 'name' || name.startsWith('data-')) n.removeAttribute(name);
  }
  el.setAttribute('inert', '');
  el.setAttribute('aria-hidden', 'true');
}

type Shown = { view: string; node: HTMLElement | null; tops: Map<Element, number> };
type Motion = { enter: Animation; dir: 1 | -1; stop: () => void };

/** `view`: the step on screen ('intro', 'results' or a question). The ref goes on the question block, keyed by step. */
export function useStepMotion(view: string) {
  const ref = useRef<HTMLDivElement & HTMLElement>(null);
  const last = useRef<Shown | null>(null);
  const motion = useRef<Motion>();
  // Every commit: remember where things stand, so a change of step knows where they were.
  useLayoutEffect(() => {
    const node = ref.current;
    const was = last.current;
    const section = node?.parentElement;
    const below = () => [...(section?.children ?? [])].filter((el): el is HTMLElement => el !== node && !el.hasAttribute('inert'));
    if (node && section && was && was.view !== view) motion.current = play(was, view, section, node, below(), motion.current);
    last.current = { view, node, tops: new Map(below().map((el) => [el, el.offsetTop])) };
  });
  return ref;
}

/** A newer step takes over from `running` where it is on screen (quick clicks do not snap). */
function play(was: Shown, view: string, section: HTMLElement, node: HTMLElement, below: HTMLElement[], running?: Motion): Motion | undefined {
  // How far in the question being left had come (null once finished), and how far the rest still has to glide.
  const done = running?.enter.effect?.getComputedTiming().progress ?? 1;
  const from = { opacity: done, transform: `translateX(${(running?.dir ?? 1) * SHIFT * (1 - done)}px)` };
  if (running) {
    for (const el of below) {
      const top = was.tops.get(el);
      if (top !== undefined) was.tops.set(el, top + new DOMMatrixReadOnly(getComputedStyle(el).transform).m42);
    }
    running.stop();
  }
  const slow = motionMs('--motion-slow'); // 0 with "reduce motion": nothing moves
  if (!slow || !node.animate) return;
  const css = getComputedStyle(document.documentElement);
  const easing = css.getPropertyValue('--ease-out').trim() || 'ease-out';
  const dir = stepDirection(was.view, view);
  const started: Animation[] = [];
  const run = (el: Element, frames: Keyframe[], options: KeyframeAnimationOptions = { duration: slow, easing }) => {
    const a = el.animate(frames, options);
    started.push(a);
    return a;
  };
  const fadeIn = (el: Element | null) => el && run(el, [{ opacity: 0 }, { opacity: 1 }]);

  const enter = run(node, [{ opacity: 0, transform: `translateX(${dir * SHIFT}px)` }, { opacity: 1, transform: 'none' }]);
  const old = was.node;
  if (old) {
    silence(old);
    old.classList.add('guide-leaving');
    section.append(old);
    run(old, [from, { opacity: 0, transform: `translateX(${-dir * SHIFT}px)` }], {
      duration: motionMs('--motion-fast'),
      easing: css.getPropertyValue('--ease-in').trim() || 'ease-in',
      fill: 'forwards',
    }).onfinish = () => old.remove();
  }
  for (const el of below) {
    const top = was.tops.get(el);
    // The phone's fixed bar stays where it is; the rest glides (transform only, so it takes clicks at once).
    if (top !== undefined && top !== el.offsetTop && getComputedStyle(el).position !== 'fixed') {
      run(el, [{ transform: `translateY(${top - el.offsetTop}px)` }, { transform: 'none' }]);
    }
  }
  fadeIn(section.querySelector('.guide-skip')); // its words change with the step
  if (dir > 0) fadeIn(section.querySelector('.guide-chips > li:last-child')); // the answer just given
  const stop = () => {
    old?.remove();
    for (const a of started) a.cancel();
  };
  return { enter, dir, stop };
}
