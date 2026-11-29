// Audit 2026-11-10, P2-006: fails when the live site's prices are old, so a stopped scrape is noticed within hours
// (GitHub emails the owner when a scheduled workflow fails). One request, read only.
//   node scripts/checks/freshness.mjs [site]      MAX_HOURS (optional) = one limit for every source; default Skroutz 30 h, the others 20 h
const site = process.argv[2] || 'https://gpu-prices-gr.vercel.app';
// Skroutz runs about twice a day (30 h); the other sources about every 12 h in practice (they share a concurrency queue; median gap 11.9 h over 34 runs, 2026-11-29), so one missed run is already stale (20 h).
const OVERRIDE = Number(process.env.MAX_HOURS) || null;
export const LIMITS = OVERRIDE ? { default: OVERRIDE, skroutz: OVERRIDE } : { skroutz: 30, default: 20 };

/** The stale sources of a manifest: [category, source, age in hours]. */
export function stale(manifest, now, limits = LIMITS) {
  const out = [];
  for (const [cat, c] of Object.entries(manifest.cats ?? {}))
    for (const [source, s] of Object.entries(c.sources ?? {})) {
      const age = (now - Date.parse(s.updatedAt)) / 36e5;
      if (!(age <= (limits[source] ?? limits.default))) out.push([cat, source, Math.round(age)]);
    }
  return out;
}

if (import.meta.url === `file://${process.argv[1].replace(/\\/g, '/').replace(/^(?!\/)/, '/')}`) {
  const res = await fetch(`${site}/data/manifest.json`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`manifest: HTTP ${res.status}`);
  const manifest = await res.json();
  const old = stale(manifest, Date.now());
  if (!Object.keys(manifest.cats ?? {}).length) throw new Error('manifest has no categories');
  for (const [cat, source, age] of old) console.error(`STALE ${cat}/${source}: ${age} h (limit ${LIMITS[source] ?? LIMITS.default} h)`);
  console.log(old.length ? `${old.length} stale source(s)` : `fresh: every source is within its limit (Skroutz ${LIMITS.skroutz} h, others ${LIMITS.default} h) (built ${manifest.builtAt})`);
  process.exit(old.length ? 1 : 0);
}
