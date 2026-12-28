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
}

export function loadConfig(): ApiConfig {
  return {
    databaseUrl: databaseUrl(),
    webOrigins: read('WEB_ORIGIN', 'http://localhost:3000').split(','),
    isCookieSecure: read('COOKIE_SECURE', 'false') !== 'false',
  };
}
