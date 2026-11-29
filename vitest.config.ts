// Unit tests (Vitest). Separate from vite.config.ts so tests never start the data plugin (it reads
// public/data and fetches the images index); the site's bundle is not affected.
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.ts', 'tests/compat/**/*.test.ts'],
    environment: 'node',
    // Tests over the real data take seconds on GitHub's runners (first CI run 2026-11-11: 5006 ms against the 5 s default).
    testTimeout: 90_000, // the headphones alternatives test needs 17 s on a fast PC and ran past 30 s on CI (2026-11-29)
    // facets, modelChunks and listFile each load the real data (218 MB) and compute for 20-30 s. With a worker per
    // runner core they starve vitest's main thread on GitHub's 4-core runners, and its 60 s RPC to the workers times out
    // ("Timeout calling onTaskUpdate", every CI run since 2026-11-14 15:12). Two workers keep it answering.
    maxWorkers: process.env.CI ? 2 : undefined,
    // The data tests compute for seconds each, test after test; a worker whose event loop never gets a turn for 60 s
    // times out its own RPC reply (the same error, 2026-11-29, also with one worker). One macrotask turn after each test fixes it.
    setupFiles: ['tests/unit/yieldAfterEach.ts'],
  },
});
