// The search page's two files. A row of search-offers.json belongs to the model at the same place in search.json, so files of
// two builds would show one model's prices under another's name (QA 4.0): the header box may have loaded the index long
// before a deploy and the page the offers after it.
import { loadManifest } from './manifest';
import type { PreparedIndex, SearchOffersFile } from './search';

/** Both files of one build. Of two builds: the manifest and both files are read once more; still different, it is an error, never a wrong price. */
export async function loadSearchFiles(
  loadIndex: (fresh?: boolean) => Promise<PreparedIndex>,
  loadOffers: (fresh?: boolean) => Promise<SearchOffersFile>,
): Promise<{ index: PreparedIndex; offers: SearchOffersFile }> {
  const both = async (fresh: boolean) => {
    const [index, offers] = await Promise.all([loadIndex(fresh), loadOffers(fresh)]);
    return { index, offers };
  };
  let files = await both(false);
  if (files.index.builtAt === files.offers.builtAt) return files;
  await loadManifest(true);
  files = await both(true);
  if (files.index.builtAt !== files.offers.builtAt) throw new Error('search files of two builds');
  return files;
}
