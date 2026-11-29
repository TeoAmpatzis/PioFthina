import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stale } from './freshness.mjs';

const now = Date.parse('2026-11-29T20:00:00Z');
const at = (h) => new Date(now - h * 36e5).toISOString();
const manifest = { cats: { gpu: { sources: {
  skroutz: { updatedAt: at(20) }, eshop: { updatedAt: at(22) }, bestprice: { updatedAt: at(5) } } } } };

test('skroutz may be 30 h old, the other sources only 20 h', () => {
  assert.deepEqual(stale(manifest, now), [['gpu', 'eshop', 22]]);
});
test('an explicit limit applies to every source', () => {
  assert.deepEqual(stale(manifest, now, { default: 4, skroutz: 4 }).map((x) => x[1]).sort(), ['bestprice', 'eshop', 'skroutz']);
});
