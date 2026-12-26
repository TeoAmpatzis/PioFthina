// After `npm run build`, in the deploy workflow: the previous deploy's /assets stay one more deploy, so pages that
// still point at them keep working while the four Workers are updated one after the other (or if one fails).
// asset-list.json = this build's own files only, so old files do not pile up.
import { existsSync, readdirSync, writeFileSync } from 'node:fs';

const site = process.argv[2];
const own = readdirSync('dist/assets');
const res = await fetch(`${site}/asset-list.json`, { signal: AbortSignal.timeout(20_000) });
if (res.status !== 404 && !res.ok) throw new Error(`asset-list.json answered ${res.status}`);
const old = res.status === 404 ? [] : await res.json(); // 404: the first deploy with a list
let kept = 0;
for (const name of old) {
  if (!/^[\w.-]+$/.test(name) || existsSync(`dist/assets/${name}`)) continue;
  const file = await fetch(`${site}/assets/${name}`, { signal: AbortSignal.timeout(20_000) });
  if (!file.ok) throw new Error(`/assets/${name} answered ${file.status}`);
  writeFileSync(`dist/assets/${name}`, Buffer.from(await file.arrayBuffer()));
  kept++;
}
writeFileSync('dist/asset-list.json', JSON.stringify(own));
console.log(`assets: ${own.length} of this build, ${kept} kept from the live one`);
