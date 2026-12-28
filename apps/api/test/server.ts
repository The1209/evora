import 'reflect-metadata';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { execFileSync } from 'node:child_process';
import { afterAll, beforeAll, beforeEach } from 'vitest';
import { createApp } from '../src/app.js';
import { ConnectionsService } from '../src/connections/connections.service.js';
import { PrismaService } from '../src/prisma.service.js';

const ORIGIN = 'http://localhost:3000';
const DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? 'postgresql://health:local-only@localhost:5433/health_test';
// Les tables sont vidées entre les tests : jamais ailleurs que dans une base dédiée.
if (!new URL(DATABASE_URL).pathname.endsWith('_test')) {
  throw new Error('TEST_DATABASE_URL doit désigner une base dont le nom finit par _test');
}
export const PASSWORD = 'sentier des crêtes';

let app: NestExpressApplication;
export let prisma: PrismaService;
let url: string;
let externalFetch: typeof fetch = () => Promise.reject(new Error('Aucun service simulé'));

/** Simule les services externes : aucun test n'appelle un vrai fournisseur. */
export const simulate = (handler: typeof fetch) => {
  externalFetch = handler;
};
export const connections = () => app.get(ConnectionsService);

async function start() {
  app = await createApp({
    databaseUrl: DATABASE_URL,
    webOrigins: [ORIGIN],
    isCookieSecure: true,
    secretsKey: Buffer.alloc(32, 7),
    assistant: { url: 'http://modele.test', model: 'modele-de-test' },
    fetch: (...parameters) => externalFetch(...parameters),
  });
  await app.listen(0, '127.0.0.1');
  url = await app.getUrl();
  prisma = app.get(PrismaService);
}

beforeAll(async () => {
  execFileSync('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], {
    cwd: new URL('..', import.meta.url),
    env: { ...process.env, DATABASE_URL },
  });
});

// Un serveur neuf par test : les compteurs de tentatives sont en mémoire.
beforeEach(async () => {
  await app?.close();
  await start();
  await prisma.user.deleteMany();
});

afterAll(() => app?.close());

export async function request(
  method: string,
  path: string,
  body?: unknown,
  cookie = '',
  origin: string | null = ORIGIN,
) {
  const response = await fetch(`${url}/${path}`, {
    method,
    headers: {
      cookie,
      ...(origin && { origin }),
      ...(body !== undefined && { 'content-type': 'application/json' }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect: 'manual',
  });
  const text = await response.text();
  const setCookie = response.headers.get('set-cookie') ?? '';
  return {
    status: response.status,
    location: response.headers.get('location'),
    body: text.startsWith('{') || text.startsWith('[') ? JSON.parse(text) : null,
    setCookie,
    cookie: setCookie.split(';')[0]!,
  };
}

export const call = (path: string, body?: unknown, cookie?: string, origin?: string | null) =>
  request(path === 'me' ? 'GET' : 'POST', `auth/${path}`, body, cookie, origin);

export const register = (email = 'alex@example.test') =>
  call('register', { email, firstName: 'Alex', password: PASSWORD });
