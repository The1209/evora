import AxeBuilder from '@axe-core/playwright';
import { strToU8, zipSync } from 'fflate';
import {
  APPLE_XML,
  buildFit,
  GARMIN_DAYS,
  GARMIN_SLEEP,
  RENPHO_CSV,
} from '../../packages/imports/src/fixtures';
import { expect, newEmail, register, test } from './fixtures';

const zip = (files: Record<string, string | Uint8Array>) =>
  Buffer.from(
    zipSync(
      Object.fromEntries(
        Object.entries(files).map(([name, content]) => [
          name,
          typeof content === 'string' ? strToU8(content) : content,
        ]),
      ),
    ),
  );

test.use({ account: 'none' });

test('importer Garmin, Apple Santé et RENPHO, puis supprimer une source', async ({ page }) => {
  await register(page, newEmail());

  await page.getByRole('link', { name: 'Importer mes données' }).click();
  const files = [
    {
      name: 'garmin.zip',
      mimeType: 'application/zip',
      buffer: zip({
        'DI_CONNECT/DI-Connect-Wellness/x_sleepData.json': JSON.stringify(GARMIN_SLEEP),
        'DI_CONNECT/DI-Connect-Aggregator/UDSFile_x.json': JSON.stringify(GARMIN_DAYS),
        'DI_CONNECT/DI-Connect-Uploaded-Files/UploadedFiles.zip': zip({ 'a.fit': buildFit() }),
      }),
    },
    {
      name: 'export.zip',
      mimeType: 'application/zip',
      buffer: zip({ 'apple_health_export/export.xml': APPLE_XML }),
    },
    { name: 'RENPHO.csv', mimeType: 'text/csv', buffer: Buffer.from(RENPHO_CSV) },
    { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('rien') },
  ];
  const importFiles = async () => {
    await page.getByLabel('Fichiers à importer').setInputFiles(files);
    const status = page.getByRole('main').getByRole('status').first();
    await expect(status).toContainText('Import terminé');
    await expect(status).toContainText('Garmin : 1 jour de suivi, 1 nuit, 1 séance');
    await expect(status).toContainText('RENPHO : 2 pesées');
    await expect(status).toContainText('notes.txt');
  };
  await importFiles();
  await page.reload();
  // Le même import, relancé, ne crée aucun doublon.
  await importFiles();

  await page.goto('/activite/garmin-20240501T160000');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Course à pied');
  await page.locator('summary', { hasText: 'Comparaison et notes' }).click();
  await expect(page.getByText('Apple Santé', { exact: true }).last()).toBeVisible();
  await expect(page.getByRole('img', { name: /Tracé de l’activité, 5/ })).toBeVisible();
  await page.goto('/sommeil?date=2024-05-01');
  await expect(page.getByRole('main')).toContainText('Score Garmin 81');
  // Virtuafood arrive par Apple Santé ; un repas saisi ici ne s'y ajoute pas.
  await page.goto('/nutrition?date=2024-05-01');
  const main = page.getByRole('main');
  await expect(main).toContainText('Total du jour noté dans Virtuafood');
  await expect(main).toContainText(/Apports importés\s*1\s200\skcal/);
  await page.getByRole('button', { name: 'Ajouter un aliment' }).click();
  await page.getByRole('button', { name: 'Saisir les valeurs à la main' }).click();
  await page.getByLabel('Nom').fill('Pomme');
  await page.getByLabel('Énergie (kcal)').fill('90');
  await page.getByRole('button', { name: 'Ajouter', exact: true }).click();
  await expect(main).toContainText('ne rien compter deux fois');
  await expect(main).toContainText(/Apports importés\s*1\s200\skcal/);
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);

  await page.goto('/sources');
  await page.getByRole('link', { name: /^Garmin garmin\.zip/ }).click();
  await expect(page.getByRole('main')).toContainText('garmin.zip');
  await page.getByRole('button', { name: 'Supprimer ces données' }).click();
  await page.getByRole('button', { name: 'Supprimer définitivement' }).click();
  await expect(page).toHaveURL('/sources');
  await expect(
    page.getByRole('main').getByRole('link', { name: /^Garmin garmin\.zip/ }),
  ).toHaveCount(0);
  // La séance d'Apple Santé, jusque-là écartée comme doublon, prend le relais.
  await page.goto('/activite/apple-health-20240501T160010');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Course à pied');
});

test('un fichier sans mesure est signalé, sans rien enregistrer', async ({ page }) => {
  await register(page, newEmail());
  await page.getByRole('link', { name: 'Importer mes données' }).click();
  await page.getByLabel('Fichiers à importer').setInputFiles({
    name: 'autre.xml',
    mimeType: 'text/xml',
    buffer: Buffer.from('<racine/>'),
  });
  await expect(page.getByText('Aucune mesure trouvée')).toBeVisible();
  await page.goto('/sources');
  await expect(page.getByText('Aucune source pour l’instant')).toBeVisible();
});
