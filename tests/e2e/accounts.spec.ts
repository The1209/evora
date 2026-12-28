import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, newEmail, PASSWORD, register, test } from './fixtures';

test.use({ account: 'none' });

async function signOut(page: Page) {
  await page.goto('/parametres');
  await page.getByRole('main').getByRole('button', { name: 'Se déconnecter' }).click();
  await expect(page).toHaveURL('/connexion');
}

async function signIn(page: Page, email: string, password = PASSWORD) {
  await page.getByLabel('Adresse e-mail').fill(email);
  await page.getByLabel('Mot de passe', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Se connecter' }).click();
}

for (const path of ['/connexion', '/inscription']) {
  test(`${path} est accessible et sans débordement`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map(({ id }) => id)).toEqual([]);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
  });
}

test('sans compte, chaque page mène à la connexion', async ({ page }) => {
  for (const path of ['/', '/sommeil', '/sources/ajouter']) {
    await page.goto(path);
    await expect(page).toHaveURL('/connexion');
  }
});

test('le profil est demandé avant tout calcul, et vérifié', async ({ page }) => {
  await page.goto('/inscription');
  await page.getByLabel('Prénom').fill('Camille');
  await page.getByLabel('Adresse e-mail').fill(newEmail());
  await page.getByLabel('Mot de passe', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Créer mon compte' }).click();
  await page.getByLabel('Taille (cm)').fill('1,81');
  await page.getByRole('button', { name: 'Continuer' }).click();
  await expect(page.getByText('Indiquez une taille de 100 à 230 cm.')).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id }) => id)).toEqual([]);
});

test('créer un compte, se déconnecter, se reconnecter', async ({ page, context }) => {
  const email = newEmail();
  await register(page, email);
  const session = (await context.cookies()).find((cookie) => cookie.name === 'session');
  expect(session).toMatchObject({ httpOnly: true, sameSite: 'Lax' });
  await signOut(page);
  await page.goto('/');
  await expect(page).toHaveURL('/connexion');
  await signIn(page, email);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Bonjour Camille');
});

test('deux comptes du même navigateur ne partagent pas leurs saisies', async ({ page }) => {
  await register(page, newEmail());
  await page.goto('/nutrition');
  const water = page.locator('section', { has: page.getByRole('heading', { name: 'Boissons' }) });
  await water.getByRole('button', { name: '250 ml' }).click();
  await expect(water).toContainText('0,25');
  await signOut(page);
  await register(page, newEmail(), 'Sacha');
  await page.goto('/nutrition');
  await expect(water.getByText('0,25')).toHaveCount(0);
});

test.describe('refus attendus', () => {
  // Le navigateur inscrit chaque réponse 4xx dans la console : ces tests s'en affranchissent.
  test.use({ allowsFailedRequests: true });

  test('signale les erreurs de saisie et une adresse déjà prise', async ({ page }) => {
    const email = newEmail();
    await page.goto('/inscription');
    await page.getByLabel('Mot de passe', { exact: true }).fill('court');
    await page.getByRole('button', { name: 'Créer mon compte' }).click();
    await expect(page.getByText('Indiquez votre prénom.')).toBeVisible();
    await expect(page.getByText('Choisissez 12 à 128 caractères')).toBeVisible();
    await register(page, email);
    await signOut(page);
    await page.goto('/inscription');
    await page.getByLabel('Prénom').fill('Alex');
    await page.getByLabel('Adresse e-mail').fill(email);
    await page.getByLabel('Mot de passe', { exact: true }).fill(PASSWORD);
    await page.getByRole('button', { name: 'Créer mon compte' }).click();
    await expect(page.getByText('Un compte existe déjà avec cette adresse.')).toBeVisible();
  });

  test('changer le mot de passe puis supprimer le compte', async ({ page }) => {
    const email = newEmail();
    const newPassword = 'refuge du col vert';
    await register(page, email);
    await page.goto('/parametres');
    await page.getByRole('button', { name: 'Changer le mot de passe' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Mot de passe actuel').fill('faux');
    await dialog.getByLabel('Nouveau mot de passe').fill(newPassword);
    await dialog.getByRole('button', { name: 'Enregistrer' }).click();
    await expect(dialog.getByText('Mot de passe actuel incorrect.')).toBeVisible();
    await dialog.getByLabel('Mot de passe actuel').fill(PASSWORD);
    await dialog.getByRole('button', { name: 'Enregistrer' }).click();
    await expect(dialog).toBeHidden();

    await page.getByRole('button', { name: 'Supprimer le compte' }).click();
    await dialog.getByLabel('Mot de passe', { exact: true }).fill(newPassword);
    await dialog.getByRole('button', { name: 'Supprimer définitivement' }).click();
    await expect(page).toHaveURL('/inscription');
    await page.goto('/connexion');
    await signIn(page, email, newPassword);
    await expect(page.getByText('Adresse e-mail ou mot de passe incorrect.')).toBeVisible();
  });
});
