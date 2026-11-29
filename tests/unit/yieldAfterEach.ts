import { afterEach } from 'vitest';

// Gives the worker's event loop a turn between tests (see vitest.config.ts).
afterEach(() => new Promise<void>((resolve) => setTimeout(resolve, 0)));
