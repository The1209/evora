import AxeBuilder from '@axe-core/playwright';
import { readFile } from 'node:fs/promises';
import { expect, test, waitForSave } from './fixtures';

test('naviguer entre les rubriques', async ({ page, isMobile }) => {
  await page.goto('/');
  await page.getByRole('button', { name: isMobile ? 'Plus' : 'Mon corps' }).click();
  await page.getByRole('link', { name: 'Sommeil', exact: true }).first().click();
  await expect(page).toHaveURL('/sommeil');
  await expect(page.getByRole('heading', { level: 1, name: 'Sommeil' })).toBeVisible();
});

test('lire ses courbes sur le tableau de bord', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Mes données' })).toBeVisible();
  for (const label of ['Durée du sommeil', 'Récupération', 'Pas', 'Poids', 'Apport calorique']) {
    await expect(page.getByRole('img', { name: new RegExp(`^${label}, du`) })).toBeVisible();
  }
  await expect(page.getByRole('heading', { name: 'Mon ressenti' })).toHaveCount(0);
  await page.getByText('7 j', { exact: true }).click();
  await expect(page.getByRole('img', { name: /^Poids, du 22 déc/ })).toBeVisible();
});

test('noter son ressenti fait apparaître sa courbe', async ({ page }) => {
  await page.goto('/journal');
  const chart = page.getByRole('heading', { name: 'Mon ressenti sur 30 jours' });
  await expect(page.getByRole('heading', { name: 'Mon ressenti' })).toBeVisible();
  await expect(chart).toHaveCount(0);
  await page.getByRole('group', { name: 'Humeur' }).getByText('4', { exact: true }).click();
  await expect(chart).toBeVisible();
});

test('changer de jour sur la page de forme', async ({ page }) => {
  await page.goto('/forme');
  await page.getByRole('button', { name: 'Jour précédent' }).click();
  await expect(page).toHaveURL('/forme?date=2026-12-27');
  await expect(page.getByText('dimanche 27 décembre').first()).toBeVisible();
  await page.getByRole('button', { name: 'Aujourd’hui' }).click();
  await expect(page).toHaveURL('/forme');
});

test('ajouter puis supprimer un aliment, avec persistance', async ({ page }) => {
  await page.goto('/nutrition');
  await page.getByRole('button', { name: 'Ajouter : Dîner' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('searchbox').fill('oeuf');
  await dialog.getByRole('button', { name: /Œufs/ }).click();
  const quantity = dialog.getByLabel(/Quantité/);
  await quantity.fill('abc');
  await dialog.getByRole('button', { name: 'Ajouter' }).click();
  await expect(dialog.getByText('Indiquez une quantité entre 1 et 5 000 g.')).toBeVisible();
  await quantity.fill('100');
  const saved = waitForSave(page);
  await dialog.getByRole('button', { name: 'Ajouter' }).click();
  await saved;
  await expect(page.getByText('143 kcal, 13 g de protéines')).toBeVisible();
  await page.reload();
  await expect(page.getByText('143 kcal, 13 g de protéines')).toBeVisible();
  await page
    .getByRole('listitem')
    .filter({ hasText: '143 kcal' })
    .getByRole('button', { name: 'Supprimer : Œufs' })
    .click();
  await expect(page.getByText('143 kcal, 13 g de protéines')).toBeHidden();
});

test('chercher un produit dans Open Food Facts et l’ajouter', async ({ page }) => {
  await page.goto('/nutrition');
  await page.getByRole('button', { name: 'Ajouter : Dîner' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('searchbox').fill('3000000000017');
  await dialog.getByRole('button', { name: 'Chercher dans Open Food Facts' }).click();
  await dialog.getByRole('button', { name: /Skyr nature, Marque de test/ }).click();
  await expect(dialog.getByLabel(/Quantité/)).toHaveValue('150');
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);
  const saved = waitForSave(page);
  await dialog.getByRole('button', { name: 'Ajouter' }).click();
  await saved;
  await expect(page.getByText('86 kcal, 14 g de protéines')).toBeVisible();
});

test("ajouter de l'eau et annuler", async ({ page }) => {
  await page.goto('/nutrition');
  const water = page.locator('section', { has: page.getByRole('heading', { name: 'Boissons' }) });
  await expect(water).toContainText('1,50');
  await water.getByRole('button', { name: '250 ml' }).click();
  await expect(water).toContainText('1,75');
  await water.getByRole('button', { name: 'Annuler le dernier ajout d’eau' }).click();
  await expect(water).toContainText('1,50');
});

test('consulter les bilans', async ({ page }) => {
  await page.goto('/bilan');
  await page.locator('summary', { hasText: 'Mesures utilisées' }).click();
  await expect(page.getByRole('table')).toContainText('Variabilité cardiaque');
  await page.getByRole('radio', { name: 'Soir' }).check({ force: true });
  await expect(page.getByText('La journée n’est pas terminée')).toBeVisible();
  await page.getByRole('radio', { name: 'Questions' }).check({ force: true });
  await page.getByRole('button', { name: /masse musculaire/ }).click();
  await expect(page.getByText(/Sources : RENPHO/)).toBeVisible();
});

test('lire le récapitulatif du mois', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Récapitulatif de décembre 2026' })).toBeVisible();
  await page.getByRole('link', { name: 'Tout lire' }).click();
  await expect(page).toHaveURL('/bilan?vue=mois');
  await expect(page.getByText('Le mois n’est pas terminé')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Pour le mois prochain' })).toBeVisible();
  await page.getByRole('button', { name: 'Mois précédent' }).click();
  await expect(page.getByRole('heading', { name: 'Récapitulatif de novembre 2026' })).toBeVisible();
  await expect(page.getByText('Le mois n’est pas terminé')).toHaveCount(0);
});

test('lire un graphique sous forme de tableau', async ({ page }) => {
  await page.goto('/composition');
  await page.getByRole('button', { name: /Afficher le tableau : Poids/ }).click();
  await expect(page.getByRole('table').first()).toContainText('28 déc. 2026');
});

test('personnaliser la page de forme', async ({ page }) => {
  await page.goto('/forme');
  await expect(page.getByRole('heading', { name: 'Objectifs' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Hydratation' })).toBeHidden();
  await page.getByRole('button', { name: 'Personnaliser' }).click();
  await page.getByRole('checkbox', { name: 'Hydratation' }).check();
  await page.getByRole('checkbox', { name: 'Objectifs' }).uncheck();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.getByRole('heading', { name: 'Hydratation' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Objectifs' })).toBeHidden();
});

test('refuser un objectif de poids imprudent puis en créer un', async ({ page }) => {
  await page.goto('/objectifs');
  await page.getByRole('button', { name: 'Nouvel objectif' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Cible (kg)').fill('50');
  await dialog.getByRole('button', { name: 'Créer l’objectif' }).click();
  await expect(dialog.getByText(/IMC inférieur à 18,5/)).toBeVisible();
  await dialog.getByLabel('Indicateur').selectOption('steps');
  await dialog.getByLabel('Cible (pas)').fill('8000');
  await dialog.getByRole('button', { name: 'Créer l’objectif' }).click();
  await expect(page.getByRole('heading', { name: 'Pas', exact: true })).toBeVisible();
});

test('trouver les applications de repas depuis les sources', async ({ page }) => {
  await page.goto('/sources');
  const main = page.getByRole('main');
  await expect(main.getByRole('link', { name: /Open Food Facts/ })).toHaveAttribute(
    'href',
    '/nutrition',
  );
  await main.getByRole('link', { name: /^Yazio/ }).click();
  await expect(page).toHaveURL('/sources/google-health');
  await expect(main).toContainText('Pour recevoir vos repas');
});

test('filtrer le catalogue de sources', async ({ page }) => {
  await page.goto('/sources/ajouter');
  await page.getByRole('searchbox').fill('strava');
  await expect(page.getByText('1 intégration', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: /Strava/ }).click();
  await expect(page.getByRole('dialog')).toContainText('IA');
  await page.keyboard.press('Escape');
  await page.getByRole('searchbox').fill('introuvable');
  await expect(page.getByText('Aucune intégration trouvée')).toBeVisible();
});

test('modifier les unités, exporter puis effacer les saisies', async ({ page }) => {
  await page.goto('/parametres');
  await page.getByLabel('Prénom').fill('Camille');
  const saved = waitForSave(page);
  await page.getByRole('radio', { name: 'Livres, miles' }).check({ force: true });
  await saved;
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Exporter' }).click(),
  ]);
  const exported = JSON.parse(await readFile(await download.path(), 'utf8'));
  expect(exported.settings).toMatchObject({ firstName: 'Camille', units: 'imperial' });

  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Bonjour Camille');
  await page.goto('/forme');
  await expect(page.getByRole('region', { name: 'Indicateurs principaux' })).toContainText('lb');

  await page.goto('/parametres');
  await page.getByRole('button', { name: 'Tout effacer' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Tout effacer' }).click();
  await expect(page.getByLabel('Prénom')).toHaveValue('');
});

test('saisir pesée, tension et analyse à la main', async ({ page }) => {
  await page.goto('/composition');
  await page.getByRole('button', { name: 'Ajouter une pesée' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Poids (kg)').fill('74,2');
  await dialog.getByLabel('Heure').fill('09:30');
  await dialog.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText(/Saisie manuelle, 28 déc\./)).toBeVisible();
  await page.goto('/sante');
  await page.getByRole('button', { name: 'Ajouter' }).click();
  await dialog.getByLabel('Analyse').fill('Vitamine B12');
  await dialog.getByLabel('Valeur').fill('310');
  await dialog.getByLabel('Unité').fill('ng/L');
  await dialog.getByRole('button', { name: 'Enregistrer' }).click();
  await page.getByRole('button', { name: /Vitamine B12/ }).click();
  await expect(page.getByRole('heading', { name: 'Vitamine B12' })).toBeVisible();
  await page.getByRole('radio', { name: 'Tension' }).check({ force: true });
  await page.getByRole('button', { name: 'Ajouter' }).click();
  await dialog.getByLabel('Systolique (mmHg)').fill('12');
  await dialog.getByLabel('Diastolique (mmHg)').fill('8');
  await dialog.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(dialog.getByText(/pas 12\/8/)).toBeVisible();
  await dialog.getByLabel('Systolique (mmHg)').fill('118');
  await dialog.getByLabel('Diastolique (mmHg)').fill('76');
  await dialog.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText('118 / 76 mmHg')).toBeVisible();
});
