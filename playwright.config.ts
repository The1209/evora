import { defineConfig, devices } from '@playwright/test';

const PORT = 3200;
const API_PORT = 4200;
const DATABASE_URL =
  process.env.E2E_DATABASE_URL ?? 'postgresql://health:local-only@localhost:5433/health_e2e';
// En local, Chrome installé évite de télécharger un navigateur ; la CI installe Chromium.
const channel = process.env.CI ? undefined : 'chrome';

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  timeout: 20_000,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : 4,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    locale: 'fr-FR',
    timezoneId: 'Europe/Paris',
    actionTimeout: 5_000,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], channel } },
    { name: 'mobile', use: { ...devices['Pixel 7'], channel } },
  ],
  webServer: [
    {
      // Même API que celle livrée, mais les services externes sont simulés.
      command: 'pnpm --filter @health/api migrate && pnpm --filter @health/api start:e2e',
      url: `http://localhost:${API_PORT}/health`,
      env: {
        E2E: 'true',
        PORT: String(PORT),
        API_PORT: String(API_PORT),
        DATABASE_URL,
        WEB_ORIGIN: `http://localhost:${PORT}`,
      },
      reuseExistingServer: false,
    },
    {
      // Le serveur autonome est celui de l'image Docker : on teste ce qui sera livré.
      command: 'pnpm start',
      url: `http://localhost:${PORT}/connexion`,
      env: { PORT: String(PORT), API_URL: `http://127.0.0.1:${API_PORT}` },
      reuseExistingServer: false,
    },
  ],
});
