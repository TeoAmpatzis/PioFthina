// every browser key the site writes is listed, shown in the privacy text and deleted
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { deleteMyData, STORED_KEYS } from '../../src/lib/myData';

const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : /\.(ts|tsx)$/.test(f) ? [p] : [];
  });

describe('my data', () => {
  it('Review Focus 5: every localStorage key in src is in STORED_KEYS', () => {
    const found = new Set<string>();
    for (const f of files('src')) {
      const s = readFileSync(f, 'utf8');
      for (const m of s.matchAll(/localStorage\.(?:getItem|setItem)\('([^']+)'/g)) found.add(m[1]);
      for (const m of s.matchAll(/(?:STORAGE_KEY|LIST_KEY|KEY)\s*=\s*'([^']+)'/g)) found.add(m[1]);
    }
    expect(found.size).toBeGreaterThanOrEqual(4);
    for (const k of found) expect(STORED_KEYS as readonly string[]).toContain(k);
  });
  it('deletes every listed key', () => {
    const removed: string[] = [];
    deleteMyData({ removeItem: (k) => void removed.push(k) });
    expect(removed).toEqual([...STORED_KEYS]);
  });
  it('blocked storage (removeItem throws) does not stop the deletion dialog: no exception', () => {
    const blocked = { removeItem: () => { throw new DOMException('denied', 'SecurityError'); } };
    expect(() => deleteMyData(blocked)).not.toThrow();
  });
  it('the privacy text names every key', () => {
    const text = readFileSync('src/content/pages.ts', 'utf8');
    for (const k of STORED_KEYS) expect(text).toContain(`\`${k}\``);
  });
});
