import { expect, it } from 'vitest';
import { simulateProviders } from '../../../packages/providers/src/fixtures.ts';
import { register, request, simulate } from './server.js';

it('cherche un produit pour un compte connecté, dans la limite du service', async () => {
  const { fetch, calls } = simulateProviders();
  simulate(fetch);
  const search = (query: string, cookie?: string) =>
    request('POST', 'foods/search', { query }, cookie);
  expect((await search('skyr')).status).toBe(401);
  expect(calls).toHaveLength(0);

  const { cookie } = await register();
  expect((await search('s', cookie)).status).toBe(400);
  const found = await search('skyr', cookie);
  expect(found.status).toBe(200);
  expect(found.body.products).toMatchObject([{ id: 'off-3000000000017', portionGrams: 150 }]);
  // Ni le compte ni la session ne partent vers le service.
  expect([...calls[0]!.headers.keys()].sort()).toEqual(['accept', 'user-agent']);

  simulate(() => Promise.resolve(new Response('', { status: 503 })));
  const failed = await search('skyr', cookie);
  expect(failed).toMatchObject({ status: 502, body: { code: 'provider_unavailable' } });

  for (let index = 0; index < 6; index += 1) await search('skyr', cookie);
  expect((await search('skyr', cookie)).status).toBe(429);
});
