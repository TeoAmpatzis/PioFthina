/** sessionStorage, like updates.ts's: it dies with the tab. */
const RELOADED = 'pfReloadedFor';

/** Something failed to load: when a newer build is live, reload to it, once per build. Offline or same build: nothing. */
export async function reloadIfNewBuild(): Promise<void> {
  try {
    const pageId = document.querySelector<HTMLMetaElement>('meta[name=build]')?.content;
    const res = await fetch('/version.json', { cache: 'no-store' });
    const { id } = (await res.json()) as { id?: string };
    if (!pageId || !id || id === pageId || sessionStorage.getItem(RELOADED) === id) return;
    sessionStorage.setItem(RELOADED, id);
    location.reload();
  } catch {
    /* offline, or no storage to guard against a loop: the error and its button stay */
  }
}
