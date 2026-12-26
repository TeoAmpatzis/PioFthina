/**
 * Scrolls to the address' #anchor. For sections drawn after their data or code arrives: the browser looked for the
 * anchor before they were there.
 */
export function scrollToHash() {
  let id = location.hash.slice(1);
  if (!id) return;
  try { id = decodeURIComponent(id); } catch { /* malformed escape (/about#%E0%A4%A): use the raw text, a missing anchor just doesn't scroll */ }
  document.getElementById(id)?.scrollIntoView();
}
