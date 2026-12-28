import 'reflect-metadata';
import { randomBytes } from 'node:crypto';
import { simulateProviders } from '../../../packages/providers/src/fixtures.ts';
import { createApp } from '../src/app.js';
import { apiPort, loadConfig } from '../src/config.js';

/** Modèle simulé : il suit le schéma demandé, avec des phrases identifiables comme fictives. */
function fakeAnswer(schema: Record<string, unknown>, name = ''): unknown {
  if (Array.isArray(schema.enum)) return schema.enum[schema.enum[0] === 'rien' ? 1 : 0];
  if (schema.type === 'object') {
    return Object.fromEntries(
      Object.entries(schema.properties as Record<string, Record<string, unknown>>).map(
        ([key, value]) => [key, fakeAnswer(value, key)],
      ),
    );
  }
  if (schema.type === 'array') return [fakeAnswer(schema.items as Record<string, unknown>, name)];
  return /manque|question|verifier/.test(name)
    ? 'Question simulée : que souhaitez-vous éclaircir ?'
    : 'Phrase simulée : il est possible que ce soit autre chose.';
}

const { fetch: providers } = simulateProviders(undefined, true);
const simulated: typeof fetch = async (input, init) => {
  const url = new URL(String(input instanceof Request ? input.url : input));
  if (url.port !== '11434') return providers(input, init);
  if (url.pathname === '/api/tags') return Response.json({ models: [{ name: 'qwen2.5:3b' }] });
  const { format } = JSON.parse(String(init?.body));
  return Response.json({ message: { content: JSON.stringify(fakeAnswer(format)) } });
};

/** API des tests de bout en bout : aucun appel ne part vers un vrai fournisseur. */
process.env.SECRETS_KEY = randomBytes(32).toString('base64');
const app = await createApp({ ...loadConfig(), fetch: simulated });
await app.listen(apiPort(), '127.0.0.1');
