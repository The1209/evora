import { readFileSync } from 'node:fs';
import { defineConfig } from 'rolldown';

const { dependencies } = JSON.parse(
  readFileSync(new URL('./package.json', import.meta.url), 'utf8'),
);
const installed = Object.keys(dependencies);

/** Les tests de bout en bout démarrent la même API, face à des services simulés. */
const input = () => (process.env.E2E ? { server: 'test/e2e-server.ts' } : { main: 'src/main.ts' });

/**
 * Les paquets du dépôt sont publiés en TypeScript, que Node n'exécute pas tel quel : ils sont intégrés
 * à l'API. Les dépendances de production restent chargées depuis `node_modules`.
 */
export default defineConfig({
  input: input(),
  platform: 'node',
  external: (id) => installed.some((name) => id === name || id.startsWith(`${name}/`)),
  output: {
    dir: process.env.E2E ? 'dist/e2e' : 'dist',
    format: 'esm',
    cleanDir: true,
    sourcemap: true,
  },
});
