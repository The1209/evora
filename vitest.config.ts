import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['packages/**/*.test.ts', 'apps/**/src/**/*.test.ts'],
    passWithNoTests: true,
    // Fuseau volontairement différent de celui de l'utilisateur : révèle les dates mal gérées.
    env: { TZ: 'America/Los_Angeles' },
    coverage: {
      provider: 'v8',
      include: ['packages/analytics/src/**/*.ts'],
      thresholds: { statements: 80, branches: 80, functions: 80, lines: 80 },
    },
  },
});
