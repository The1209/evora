import 'reflect-metadata';
import { randomBytes } from 'node:crypto';
import { simulateProviders } from '../../../packages/providers/src/fixtures.ts';
import { createApp } from '../src/app.js';
import { apiPort, loadConfig } from '../src/config.js';

/** API des tests de bout en bout : aucun appel ne part vers un vrai fournisseur. */
process.env.SECRETS_KEY = randomBytes(32).toString('base64');
const app = await createApp({ ...loadConfig(), fetch: simulateProviders(undefined, true).fetch });
await app.listen(apiPort(), '127.0.0.1');
