import 'reflect-metadata';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { execFileSync } from 'node:child_process';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { hashToken } from '../src/auth/auth.service.js';
import { hashPassword, verifyPassword } from '../src/auth/password.js';
import { PrismaService } from '../src/prisma.service.js';

const ORIGIN = 'http://localhost:3000';
const DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? 'postgresql://health:local-only@localhost:5433/health_test';
// Les tables sont vidées entre les tests : jamais ailleurs que dans une base dédiée.
if (!new URL(DATABASE_URL).pathname.endsWith('_test')) {
  throw new Error('TEST_DATABASE_URL doit désigner une base dont le nom finit par _test');
}
const PASSWORD = 'sentier des crêtes';

let app: NestExpressApplication;
let prisma: PrismaService;
let url: string;

async function start() {
  app = await createApp({ databaseUrl: DATABASE_URL, webOrigins: [ORIGIN], isCookieSecure: true });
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

async function call(path: string, body?: unknown, cookie = '', origin: string | null = ORIGIN) {
  const response = await fetch(`${url}/auth/${path}`, {
    method: path === 'me' ? 'GET' : 'POST',
    headers: {
      cookie,
      ...(origin && { origin }),
      ...(body !== undefined && { 'content-type': 'application/json' }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  const setCookie = response.headers.get('set-cookie') ?? '';
  return {
    status: response.status,
    body: text ? JSON.parse(text) : null,
    setCookie,
    cookie: setCookie.split(';')[0]!,
  };
}

const register = (email = 'alex@example.test') =>
  call('register', { email, firstName: 'Alex', password: PASSWORD });

describe('mots de passe', () => {
  it('sont salés, vérifiables et insensibles à la forme Unicode', async () => {
    const [first, second] = await Promise.all([hashPassword(PASSWORD), hashPassword(PASSWORD)]);
    expect(first).not.toBe(second);
    expect(first).not.toContain(PASSWORD);
    expect(await verifyPassword(PASSWORD.normalize('NFD'), first)).toBe(true);
    expect(await verifyPassword('autre mot de passe', first)).toBe(false);
    expect(await verifyPassword(PASSWORD, 'illisible')).toBe(false);
  });
});

describe('inscription', () => {
  it('crée le compte, ouvre une session protégée et ne stocke aucun secret en clair', async () => {
    const created = await register('  Alex@Example.test ');
    expect(created.status).toBe(201);
    expect(created.body).toEqual({
      user: { id: expect.any(String), email: 'alex@example.test', firstName: 'Alex' },
    });
    expect(created.setCookie).toMatch(/HttpOnly; Secure; SameSite=Lax/);
    expect((await call('me', undefined, created.cookie)).body.user.firstName).toBe('Alex');

    const stored = await prisma.user.findFirstOrThrow({ include: { sessions: true } });
    const token = created.cookie.split('=')[1]!;
    expect(stored.passwordHash).toMatch(/^scrypt\$/);
    expect(stored.sessions[0]!.tokenHash).toBe(hashToken(token));
    expect(JSON.stringify(stored)).not.toContain(token);
  });

  it('refuse une adresse déjà utilisée, quelle que soit la casse', async () => {
    await register();
    const second = await register('ALEX@example.test');
    expect([second.status, second.body.code]).toEqual([409, 'email_taken']);
  });

  it('nomme les champs invalides', async () => {
    const response = await call('register', { email: 'x', firstName: ' ', password: 'court' });
    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      code: 'invalid_input',
      fields: ['email', 'firstName', 'password'],
    });
    const repeated = await call('register', {
      email: 'a@example.test',
      firstName: 'A',
      password: 'aaaaaaaaaaaaaa',
    });
    expect(repeated.body.fields).toEqual(['password']);
  });
});

describe('connexion', () => {
  it('ne distingue pas une adresse inconnue d’un mauvais mot de passe', async () => {
    await register();
    const wrong = await call('login', { email: 'alex@example.test', password: 'faux' });
    const unknown = await call('login', { email: 'inconnu@example.test', password: 'faux' });
    expect(wrong.status).toBe(401);
    expect(unknown).toEqual(wrong);
  });

  it('puis déconnexion : la session n’est plus utilisable', async () => {
    await register();
    const { cookie, status } = await call('login', {
      email: 'alex@example.test',
      password: PASSWORD,
    });
    expect(status).toBe(200);
    expect((await call('logout', undefined, cookie)).status).toBe(204);
    const after = await call('me', undefined, cookie);
    expect(after.body).toEqual({ user: null });
    expect(after.setCookie).toContain('session=;');
  });

  it('refuse une session expirée', async () => {
    const { cookie } = await register();
    await prisma.session.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await call('me', undefined, cookie)).body).toEqual({ user: null });
  });

  it('bloque un compte après dix tentatives, sans bloquer les autres', async () => {
    const attempt = (email: string) => call('login', { email, password: 'faux' });
    for (let index = 0; index < 10; index += 1) {
      expect((await attempt('alex@example.test')).status).toBe(401);
    }
    expect((await attempt('ALEX@example.test')).status).toBe(429);
    expect((await attempt('autre@example.test')).status).toBe(401);
  });
});

describe('gestion du compte', () => {
  it('changer le mot de passe ferme les autres sessions', async () => {
    const { cookie: phone } = await register();
    const { cookie: laptop } = await call('login', {
      email: 'alex@example.test',
      password: PASSWORD,
    });
    const newPassword = 'refuge du col vert';
    const refused = await call('password', { currentPassword: 'faux', newPassword }, laptop);
    expect(refused.status).toBe(401);
    const changed = await call('password', { currentPassword: PASSWORD, newPassword }, laptop);
    expect(changed.status).toBe(204);
    expect((await call('me', undefined, phone)).body.user).toBeNull();
    expect((await call('me', undefined, laptop)).body.user).toBeNull();
    expect((await call('me', undefined, changed.cookie)).body.user).not.toBeNull();
    const login = await call('login', { email: 'alex@example.test', password: newPassword });
    expect(login.status).toBe(200);
  });

  it('supprime uniquement le compte concerné, mot de passe à l’appui', async () => {
    const { cookie } = await register();
    await register('autre@example.test');
    expect((await call('delete-account', { password: 'faux' }, cookie)).status).toBe(401);
    expect((await call('delete-account', { password: PASSWORD }, cookie)).status).toBe(204);
    const users = await prisma.user.findMany({ include: { sessions: true } });
    expect(users.map((user) => [user.email, user.sessions.length])).toEqual([
      ['autre@example.test', 1],
    ]);
  });

  it('exige une session et une origine connue', async () => {
    const anonymous = await call('delete-account', { password: PASSWORD });
    expect([anonymous.status, anonymous.body.code]).toEqual([401, 'signed_out']);
    const { cookie } = await register();
    for (const origin of ['https://ailleurs.example', null]) {
      const forged = await call('delete-account', { password: PASSWORD }, cookie, origin);
      expect(forged.status).toBe(403);
    }
    expect(await prisma.user.count()).toBe(1);
  });
});
