import { defineConfig } from 'vitest/config';

/** Tests d'intégration : ils demandent PostgreSQL, d'où une suite séparée des tests unitaires. */
export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    fileParallelism: false,
    testTimeout: 20_000,
    hookTimeout: 30_000,
  },
});
