import { copyFileSync, existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import dataFiles from './vite-plugin-data';

const vercel = JSON.parse(readFileSync(new URL('./vercel.json', import.meta.url), 'utf8')) as { headers: { source: string; headers: { key: string; value: string }[] }[] };
const securityHeaders = Object.fromEntries((vercel.headers.find((h) => h.source === '/(.*)')?.headers ?? []).map((h) => [h.key, h.value]));

/**
 * Real URLs: unknown addresses are answered with 404.html (app pages have their own files or a vercel.json rewrite to
 * index.html; model addresses are files too, src/lib/staticPages.ts), so 404.html is the app itself, which then moves an old
 * renamed product address to its new one or shows its 404 / "gone" page, with the status 404.
 */
function notFoundPage(): Plugin {
  let outDir = 'dist';
  return {
    name: 'builddraft-404',
    apply: 'build',
    configResolved(c) {
      outDir = resolve(c.root, c.build.outDir);
    },
    closeBundle() {
      // A failed build has no index.html: copying would hide the build's own error (the data check's reason).
      if (existsSync(join(outDir, 'index.html'))) copyFileSync(join(outDir, 'index.html'), join(outDir, '404.html'));
    },
  };
}

// The deployed build's id: the page carries it (__BUILD_ID__) and /version.json says which one is live (src/lib/updates.ts compares them).
const BUILD_ID = process.env.BUILD_ID ?? process.env.VERCEL_DEPLOYMENT_ID ?? process.env.VERCEL_GIT_COMMIT_SHA ?? String(Date.now());

function buildVersion(): Plugin {
  return {
    transformIndexHtml: () => [{ tag: 'meta', attrs: { name: 'build', content: BUILD_ID } }],
    name: 'pf-build-version',
    apply: 'build',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ id: BUILD_ID }) });
    },
  };
}

export default defineConfig({
  plugins: [react(), dataFiles(), notFoundPage(), buildVersion()],
  // dist/.vite/manifest.json: scripts/checks/js-budget.mjs reads the page chunks from it.
  build: { manifest: true },
  // The dev server is reachable from other devices only on request (phone testing): DEV_HOST=1 npm run dev.
  server: { port: 5174, host: !!process.env.DEV_HOST },
  // The preview sends the site's security headers (vercel.json), so the browser tests run under the live policy.
  preview: { headers: securityHeaders },
});
