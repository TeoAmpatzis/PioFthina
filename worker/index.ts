// Cloudflare Worker: runs only for addresses with no file in dist/ (static assets are served first, wrangler.jsonc).
// A model page is index.html with the model's own <head>, built on request from its data chunk (the build does not
// write 40,000 HTML files there); an app address without a page is index.html; the rest is 404.html with status 404.
// Responses from env.ASSETS keep the headers of public/_headers.
import { modelChunkOf, modelChunkPath } from '../src/lib/modelData';
import { pageMeta } from '../src/lib/pageMeta';
import { APP_SEGMENTS, CATEGORY_LIST } from '../src/lib/routes';
import { slugLookup } from '../src/lib/slug';
import { modelMetaData, withMeta } from '../src/lib/staticPages';
import type { ModelChunk } from '../src/types';

type Env = { ASSETS: { fetch(url: URL): Promise<Response> } };

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(null, { status: 405 });
    const url = new URL(request.url);
    if (url.pathname !== '/' && url.pathname.endsWith('/')) {
      // One leading slash: a path such as //host would be read as another site.
      url.pathname = url.pathname.replace(/\/+$/, '').replace(/^\/*/, '/');
      return Response.redirect(url.toString(), 308);
    }
    // "/" and "/404", not the .html names: html_handling redirects those.
    const asset = (path: string) => env.ASSETS.fetch(new URL(path, url));
    const [, first, slug, ...rest] = url.pathname.split('/');
    if (slug === undefined && APP_SEGMENTS.some((s) => s === first)) return asset('/');

    const cat = CATEGORY_LIST.find((c) => c === first);
    if (cat && slug && !rest.length) {
      const k = slugLookup(cat, slug); // the chunks' key (modelData.loadModel)
      const chunk = await asset(`/${modelChunkPath(cat, modelChunkOf(k))}`);
      if (chunk.ok) {
        const { models } = (await chunk.json()) as ModelChunk;
        const entry = Object.prototype.hasOwnProperty.call(models, k) ? models[k] : undefined;
        if (entry?.listings.length) {
          const page = await asset('/');
          const headers = new Headers(page.headers);
          headers.delete('etag'); // it is index.html's, not this page's
          return new Response(withMeta(await page.text(), pageMeta(`/${cat}/${entry.slug}`, 'el', modelMetaData(entry))), { headers });
        }
      }
    }
    const missing = await asset('/404');
    return new Response(missing.body, { status: 404, headers: missing.headers });
  },
};
