// scripts/checks/js-budget.test.mjs — run: node --test scripts/checks/js-budget.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { closure } from './js-budget.mjs';

const manifest = {
  'index.html': { file: 'assets/index.js', isEntry: true, imports: ['_shared.js'] },
  '_shared.js': { file: 'assets/shared.js' },
  'src/shell/CategoryPage.tsx': { file: 'assets/cat.js', isDynamicEntry: true, imports: ['_shared.js', '_list.js'] },
  '_list.js': { file: 'assets/list.js', css: ['assets/list.css'] },
  'src/components/Builder.tsx': { file: 'assets/builder.js', isDynamicEntry: true },
};

test('home = entry and its static imports only', () => {
  assert.deepEqual(closure(manifest, []).sort(), ['assets/index.js', 'assets/shared.js']);
});

test('a page adds its own chunk and imports, each file once', () => {
  assert.deepEqual(closure(manifest, ['src/shell/CategoryPage.tsx']).sort(), ['assets/cat.js', 'assets/index.js', 'assets/list.js', 'assets/shared.js']);
});

test('an unknown key adds nothing', () => {
  assert.deepEqual(closure(manifest, ['src/nope.tsx']).sort(), ['assets/index.js', 'assets/shared.js']);
});
