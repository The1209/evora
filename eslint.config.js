import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTypescript from 'eslint-config-next/typescript';

export default defineConfig([
  globalIgnores([
    '**/.next/**',
    '**/coverage/**',
    '**/dist/**',
    'apps/api/src/generated/**',
    '**/next-env.d.ts',
    'playwright-report/**',
    'test-results/**',
  ]),
  ...nextVitals,
  ...nextTypescript,
  {
    settings: { next: { rootDir: 'apps/web' }, react: { version: '19' } },
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', ignoreRestSiblings: true },
      ],
      '@typescript-eslint/consistent-type-imports': 'error',
      'no-console': 'error',
      // Règle propre au Pages Router, non utilisé ici.
      '@next/next/no-html-link-for-pages': 'off',
    },
  },
  {
    // Les calculs doivent rester purs et indépendants de l'interface.
    files: ['packages/{types,analytics,connectors,test-data,imports,providers}/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: ['react', 'react-dom', 'next/*', '@health/ui*'] },
      ],
    },
  },
]);
