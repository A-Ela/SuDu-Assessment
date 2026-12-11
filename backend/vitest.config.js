import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    coverage: {
      include: ['src/**/*.js'],
      // Process entry point: exercised by running the app, not by unit tests.
      exclude: ['src/server.js'],
      thresholds: { lines: 90, functions: 90, branches: 80 },
    },
  },
});
