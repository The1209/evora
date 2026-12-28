import { randomBytes } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

/** Base locale de `compose.yml`, publiée sur la boucle locale uniquement. */
const LOCAL_DATABASE = 'postgresql://health:local-only@localhost:5433/health';

function read(name: string, localValue: string): string {
  const value = process.env[name];
  if (value) return value;
  if (process.env.NODE_ENV === 'production') throw new Error(`Variable requise : ${name}`);
  return localValue;
}

export const databaseUrl = () => read('DATABASE_URL', LOCAL_DATABASE);

/** Variable distincte de `PORT`, que les outils de développement définissent pour le site. */
export const apiPort = () => Number(process.env.API_PORT ?? 4000);

export interface ApiConfig {
  databaseUrl: string;
  /** Origines du site autorisées à modifier des données. */
  webOrigins: string[];
  isCookieSecure: boolean;
  /** Clé de 32 octets protégeant les identifiants des services connectés. `null` : fonction désactivée. */
  secretsKey: Buffer | null;
  /** Modèle hébergé par l'utilisateur, au format Ollama. `null` : l'application fonctionne sans IA. */
  assistant: { url: string; model: string } | null;
  /** Remplacé par les tests, qui simulent les services externes. */
  fetch?: typeof fetch;
}

/** Hors de Git (voir `.gitignore`), à côté de l'API quel que soit le dossier de lancement. */
const LOCAL_KEY_FILE = path.join(import.meta.dirname, '../.local/secrets-key');

/** En local, une clé est créée au premier démarrage. La perdre oblige seulement à reconnecter les services. */
function readLocalKey(file: string): Buffer {
  try {
    return readFileSync(file);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
    writeFileSync(file, randomBytes(32), { mode: 0o600, flag: 'wx' });
    return readFileSync(file);
  }
}

export function loadSecretsKey(localFile = LOCAL_KEY_FILE): Buffer | null {
  const value = process.env.SECRETS_KEY;
  if (!value && process.env.NODE_ENV === 'production') return null;
  const key = value ? Buffer.from(value, 'base64') : readLocalKey(localFile);
  if (key.length !== 32) throw new Error('SECRETS_KEY doit contenir 32 octets en base64');
  return key;
}

/** Assez léger pour un ordinateur portable récent. */
export const DEFAULT_MODEL = 'qwen2.5:3b';

function loadAssistant(): ApiConfig['assistant'] {
  const isProduction = process.env.NODE_ENV === 'production';
  const url = process.env.AI_URL ?? (isProduction ? '' : 'http://localhost:11434');
  return url ? { url, model: process.env.AI_MODEL || DEFAULT_MODEL } : null;
}

export function loadConfig(): ApiConfig {
  return {
    databaseUrl: databaseUrl(),
    webOrigins: read('WEB_ORIGIN', 'http://localhost:3000').split(','),
    isCookieSecure: read('COOKIE_SECURE', 'false') !== 'false',
    secretsKey: loadSecretsKey(),
    assistant: loadAssistant(),
  };
}
