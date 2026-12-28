import { describe, expect, it } from 'vitest';
import { COMPARE_DEFAULT } from '../../src/lib/compare/flagDefault';
import { sitemaps } from '../../src/lib/sitemap';
import type { ModelChunk } from '../../src/types';

const chunk = (...slugs: string[]) => ({ models: Object.fromEntries(slugs.map((s) => [s, { slug: s }])) }) as unknown as ModelChunk;

describe('sitemaps', () => {
  const out = sitemaps({ gpu: [chunk('rtx-5060-ti', 'rx-9070'), chunk('arc-b570')], cpu: [chunk('ryzen-5-7600')] }, '2026-11-08T10:00:00Z');
  it('lists every model under its category and the fixed pages', () => {
    expect(out['sitemap-gpu.xml']).toContain('<loc>https://piofthina.gr/gpu/arc-b570</loc>');
    expect(out['sitemap-gpu.xml'].match(/<url>/g)).toHaveLength(3);
    expect(out['sitemap-cpu.xml']).toContain('/cpu/ryzen-5-7600');
    expect(out['sitemap-pages.xml']).toContain('<loc>https://piofthina.gr/</loc>');
    expect(out['sitemap-pages.xml']).toContain('<loc>https://piofthina.gr/parts</loc>');
    expect(out['sitemap-pages.xml']).toContain('<loc>https://piofthina.gr/deals</loc>');
    expect(out['sitemap-pages.xml']).toContain('<loc>https://piofthina.gr/guide</loc>');
    expect(out['sitemap-pages.xml']).toContain('<loc>https://piofthina.gr/terms</loc>');
  });
  it('leaves out /list: it is personal and noindex', () => {
    for (const f of Object.values(out)) expect(f).not.toContain('<loc>https://piofthina.gr/list</loc>');
  });
  it('lists /compare only while comparison is switched on', () => {
    expect(out['sitemap-pages.xml'].includes('/compare</loc>')).toBe(COMPARE_DEFAULT || process.env.VITE_COMPARE === '1');
  });
  it('the index points at every file', () => {
    for (const f of Object.keys(out).filter((k) => k !== 'sitemap.xml')) expect(out['sitemap.xml']).toContain(`/${f}</loc>`);
  });
});
