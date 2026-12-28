import AxeBuilder from '@axe-core/playwright';
import { TEST_ACCOUNT, TEST_CLIENT, TEST_KEY } from '../../packages/providers/src/fixtures';
import { expect, newEmail, register, test } from './fixtures';

test.use({ account: 'none', allowsFailedRequests: true });

test('connecter Garmin avec une clé, voir ses mesures, puis déconnecter', async ({ page }) => {
  await register(page, newEmail());
  await page.getByRole('link', { name: 'Connecter une application' }).click();
  await page
    .getByRole('main')
    .getByRole('link', { name: /Garmin Connect/ })
    .click();
  const main = page.getByRole('main');
  await expect(main.getByRole('link', { name: /Créer ma clé/ })).toHaveAttribute(
    'href',
    /^https:\/\/connect\.garmin\.com\//,
  );
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);

  await page.getByLabel('Clé personnelle').fill('mauvaise-cle');
  await page.getByRole('button', { name: 'Connecter', exact: true }).click();
  await expect(main.getByText('Identifiants refusés par le service')).toBeVisible();
  // Une espace copiée avec la clé est ignorée.
  await page.getByLabel('Clé personnelle').fill(` ${TEST_KEY} `);
  await page.getByRole('button', { name: 'Connecter', exact: true }).click();
  await expect(main.getByText('Garmin est connecté')).toBeVisible({ timeout: 15_000 });
  await expect(main).toContainText('Séances');

  await page.goto('/sommeil?date=2026-12-20');
  await expect(main).toContainText('Score Garmin 84');
  await page.goto('/sources');
  await expect(main.getByRole('link', { name: /Garmin Connect.*Connecté/ })).toBeVisible();

  await page.goto('/sources/garmin');
  await main.getByRole('button', { name: 'Déconnecter' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Déconnecter' }).click();
  await expect(page.getByLabel('Clé personnelle')).toBeVisible();
  // Les mesures déjà reçues restent.
  await page.goto('/sommeil?date=2026-12-20');
  await expect(main).toContainText('Score Garmin 84');
});

test('connecter RENPHO avec son compte, après avertissement', async ({ page }) => {
  await register(page, newEmail());
  await page.goto('/sources/renpho');
  const main = page.getByRole('main');
  await expect(main.getByText('Connexion non officielle')).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);
  await page.getByLabel('Adresse e-mail RENPHO').fill(TEST_ACCOUNT.email);
  await page.getByLabel('Mot de passe RENPHO').fill(TEST_ACCOUNT.password);
  await page.getByRole('button', { name: 'Connecter', exact: true }).click();
  await expect(main.getByText('RENPHO est connecté')).toBeVisible({ timeout: 15_000 });
  await page.goto('/composition');
  await expect(main).toContainText('75,4');
});

test('connecter Strava en passant par sa page d’autorisation', async ({ page }) => {
  await register(page, newEmail());
  let isAccepted = false;
  // Remplace la page de Strava : aucun appel ne part vers le vrai service.
  await page.route('https://www.strava.com/oauth/authorize**', async (route) => {
    const query = new URL(route.request().url()).searchParams;
    const back = new URL(query.get('redirect_uri')!);
    back.search = new URLSearchParams({
      state: query.get('state')!,
      ...(isAccepted ? { code: 'code-de-test' } : { error: 'access_denied' }),
    }).toString();
    await route.fulfill({
      contentType: 'text/html; charset=utf-8',
      body: `<a href="${back.href.replaceAll('&', '&amp;')}">Répondre</a>`,
    });
  });
  const main = page.getByRole('main');
  const authorize = async () => {
    await page.getByLabel('Identifiant client (Client ID)').fill(TEST_CLIENT.clientId);
    await page.getByLabel('Secret client (Client Secret)').fill(TEST_CLIENT.clientSecret);
    await page.getByRole('button', { name: 'Connecter', exact: true }).click();
    await page.getByRole('link', { name: 'Répondre' }).click();
  };
  await page.goto('/sources/strava');
  await expect(page.getByLabel('Adresse de redirection à recopier')).toHaveValue(
    'http://localhost:3200/api/connections/strava/callback',
  );
  await authorize();
  await expect(main.getByText('Vous avez refusé l’accès')).toBeVisible();
  isAccepted = true;
  await authorize();
  await expect(main.getByText('Strava est connecté')).toBeVisible({ timeout: 15_000 });
  await page.goto('/activite/strava-20261220T110000');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sortie du midi');
});

test('une page restée ouverte reçoit les mesures synchronisées entre-temps', async ({ page }) => {
  let lastSyncAt = '2026-12-28T08:00:00.000Z';
  await page.route('**/api/connections', (route) =>
    route.fulfill({
      json: {
        isAvailable: true,
        redirectBase: '',
        connections: [
          {
            source: 'garmin',
            status: 'active',
            error: null,
            failures: [],
            remainingDetails: 0,
            lastSyncAt,
            nextSyncAt: null,
            isSyncing: false,
          },
        ],
      },
    }),
  );
  const first = page.waitForResponse('**/api/connections');
  await register(page, newEmail());
  await first;
  lastSyncAt = '2026-12-28T09:00:00.000Z';
  const reload = page.waitForResponse((response) => response.url().endsWith('/api/data'));
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  expect((await reload).ok()).toBe(true);
});
