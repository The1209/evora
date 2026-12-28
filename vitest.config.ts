import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { alias: { '@': path.join(import.meta.dirname, 'apps/web/src') } },
  test: {
    include: ['packages/**/*.test.ts', 'apps/**/src/**/*.test.ts'],
    // Fuseau volontairement différent de celui de l'utilisateur : révèle les dates mal gérées.
    env: { TZ: 'America/Los_Angeles' },
    coverage: {
      provider: 'v8',
      include: [
        'packages/{analytics,evolution,imports,providers}/src/**/*.ts',
        'apps/web/src/{features,data,lib}/**/*.ts',
      ],
      thresholds: { statements: 80, branches: 80, functions: 80, lines: 80 },
    },
  },
});
