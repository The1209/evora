import { afterEach, expect, it, vi } from 'vitest';
import { apiPort } from '../src/config.js';

afterEach(() => vi.unstubAllEnvs());

it("n'occupe jamais le port du site, même si PORT est défini", () => {
  vi.stubEnv('PORT', '3000');
  expect(apiPort()).toBe(4000);
  vi.stubEnv('API_PORT', '4200');
  expect(apiPort()).toBe(4200);
});
