// QA section 6, test 11 (H4): the old host must not come back into metadata, the sitemap or robots.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SITE } from '../../src/lib/pageMeta';

const OLD = /gpu-prices-gr[\w-]*\.(vercel\.app|workers\.dev)/;
const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (e.name === 'data' ? [] : files(join(dir, e.name))) : [join(dir, e.name)]));

describe('site domain', () => {
  it('is piofthina.gr, and nothing that ships names the old host', () => {
    expect(SITE).toBe('https://piofthina.gr');
    const shipped = ['index.html', 'vite-plugin-data.ts', ...files('src'), ...files('public')];
    expect(shipped.length).toBeGreaterThan(100); // the walk really found the sources
    expect(shipped.filter((f) => OLD.test(readFileSync(f, 'utf8')))).toEqual([]);
  });
});
