import type { MouseEvent } from 'react';

/** A click on a <dialog>'s own backdrop: outside its box. A click on its padding has the dialog as target too, so `target` alone is not enough. */
export const onBackdrop = (e: MouseEvent<HTMLDialogElement>, close: () => void) => {
  if (e.target !== e.currentTarget) return;
  const r = e.currentTarget.getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close();
};
