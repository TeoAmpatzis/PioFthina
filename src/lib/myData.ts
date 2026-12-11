// The browser keys the site writes (privacy page, "Delete my data"). A new key goes here, in the privacy text and in
// PRIVACY_UPDATED (src/lib/site.ts); tests/unit/myData.test.ts fails otherwise.
export const STORED_KEYS = ['lang', 'theme', 'pcBuild', 'pcBuilds', 'pfCompare:v1', 'bdCompare:v1', 'pfList:v1', 'pfRecent:v1', 'pfSearches:v1'] as const;

/** Blocked storage (private mode, a policy) throws on access: nothing was kept there, so the caller carries on. */
export function deleteMyData(storage?: Pick<Storage, 'removeItem'>): void {
  try {
    const s = storage ?? localStorage;
    for (const k of STORED_KEYS) s.removeItem(k);
  } catch {
    /* nothing to delete */
  }
}
