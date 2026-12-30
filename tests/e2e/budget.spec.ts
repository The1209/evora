import { expect, test, waitForSave } from './fixtures';

test('noter l’épargne du mois et retrouver le reste à dépenser', async ({ page }) => {
  await page.goto('/budget');
  const main = page.getByRole('main');
  // 2 100 − 720 − 312,50 − 200 encore à mettre de côté.
  await expect(main).toContainText(/867,50\s€/);
  await expect(main).toContainText(/600\s€ sur 2\s000\s€/);
  await expect(main).toContainText('Après avoir réservé');
  let saved = waitForSave(page);
  await main.getByRole('button', { name: /^Noter 200\s€ mis de côté : Voyage/ }).click();
  await saved;
  await expect(main).toContainText(/800\s€ sur 2\s000\s€/);
  await expect(main).toContainText(/867,50\s€/);
  await expect(main.getByRole('button', { name: /^Noter/ })).toHaveCount(0);

  await page.getByRole('button', { name: 'Ajouter un mouvement', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(dialog.getByText('Indiquez un montant positif')).toBeVisible();
  await dialog.getByLabel('Montant (€)').fill('17,50 €');
  await dialog.getByLabel('Catégorie').selectOption('leisure');
  await dialog.getByLabel('Nom (facultatif)').fill('Cinéma');
  saved = waitForSave(page);
  await dialog.getByRole('button', { name: 'Enregistrer' }).click();
  await saved;
  await page.reload();
  await expect(main).toContainText(/850\s€/);
  await main.getByRole('button', { name: /^Supprimer : Cinéma/ }).click();
  await expect(main).toContainText(/867,50\s€/);
});

test('un changement mensuel ne modifie pas les mois passés', async ({ page }) => {
  await page.goto('/budget');
  const main = page.getByRole('main');
  await main.getByRole('button', { name: 'Modifier : Loyer' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Montant (€)').fill('800');
  await dialog.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(main).toContainText(/Dont 800\s€ de dépenses fixes/);
  await main.getByRole('button', { name: 'Mois précédent' }).click();
  await expect(main).toContainText('Novembre 2026');
  await expect(main).toContainText(/Dont 720\s€ de dépenses fixes/);
});

test.describe('compte sans budget', () => {
  test.use({ account: 'empty' });
  test('partir de zéro jusqu’à une épargne mensuelle', async ({ page }) => {
    await page.goto('/budget');
    const main = page.getByRole('main');
    const dialog = page.getByRole('dialog');
    await main.getByRole('button', { name: 'Ajouter mon revenu' }).click();
    await dialog.getByLabel('Montant (€)').fill('1 800');
    await dialog.getByRole('button', { name: 'Enregistrer' }).click();
    await main.getByRole('button', { name: 'Nouvelle épargne' }).click();
    await dialog.getByLabel('Nom').fill('Imprévus');
    await dialog.getByLabel(/À mettre de côté/).fill('150');
    await dialog.getByRole('button', { name: 'Créer l’épargne' }).click();
    await expect(main).toContainText(/1\s650\s€/);
    await page.goto('/notifications');
    await expect(main).toContainText('Épargne du mois à mettre de côté');
  });
});
