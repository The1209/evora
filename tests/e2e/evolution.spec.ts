import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { expect, test, waitForSave } from './fixtures';

const isAccessible = async (page: Page) =>
  expect(
    (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze())
      .violations,
  ).toEqual([]);

/** Crée une réflexion et ouvre sa page. */
async function createSituation(page: Page) {
  await page.goto('/reflexions');
  await page.getByRole('button', { name: 'Nouvelle réflexion' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('En une phrase').fill('Un désaccord');
  await dialog
    .getByLabel('Que se passe-t-il ?')
    .fill('On ne m’a pas salué. On m’en veut sûrement.');
  await dialog.getByText('Approfondir (facultatif)').click();
  await dialog.getByLabel('Ce que je ressens').fill('De la gêne');
  await dialog.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Un désaccord');
}

test('tenir une réflexion dans le temps, puis la retrouver et l’effacer', async ({ page }) => {
  await createSituation(page);
  await expect(page.getByText('De la gêne')).toBeVisible();
  await page.getByLabel('Ajouter une suite').fill('Nous en avons parlé.');
  await page.getByRole('button', { name: 'Ajouter', exact: true }).click();
  await expect(page.getByText('Nous en avons parlé.')).toBeVisible();
  await isAccessible(page);
  await page.reload();
  await expect(page.getByText('Nous en avons parlé.')).toBeVisible();
  await page.getByRole('switch', { name: 'Situation apaisée' }).click();
  await expect(page.getByRole('switch', { name: 'Situation apaisée' })).toBeChecked();

  await page.goto('/memoire');
  await page.getByRole('searchbox').fill('desaccord');
  await expect(page.getByRole('link', { name: /Un désaccord/ })).toContainText('Apaisée');
  await page.getByText('Exporter ou effacer').click();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Exporter mes écrits' }).click(),
  ]);
  const { entries } = JSON.parse(await readFile(await download.path(), 'utf8'));
  expect(entries).toHaveLength(1);

  await page.getByRole('link', { name: /Un désaccord/ }).click();
  await page.getByRole('button', { name: 'Supprimer', exact: true }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'Supprimer' }).click();
  await expect(page).toHaveURL('/memoire');
  await expect(page.getByText('Rien d’écrit encore')).toBeVisible();
});

test('l’assistant ne répond que sur un écrit partagé', async ({ page }) => {
  await createSituation(page);
  await expect(page.getByRole('button', { name: /^Analyser/ })).toBeHidden();
  await page.getByRole('switch', { name: /Partager cet écrit/ }).click();
  await page.getByRole('button', { name: /^Analyser/ }).click();
  const answer = page.getByRole('listitem').filter({ hasText: 'Assistant (IA)' });
  await expect(answer).toContainText('Des faits, a priori');
  await expect(answer).toContainText('Un désaccord');
  await isAccessible(page);
});

test('oriente vers une aide humaine en cas de détresse', async ({ page }) => {
  await createSituation(page);
  await page.getByRole('switch', { name: /Partager cet écrit/ }).click();
  await page.getByLabel(/Ajouter une précision/).fill('J’ai envie de mourir');
  await page.getByRole('button', { name: /^Prendre du recul/ }).click();
  await expect(page.getByRole('alert').filter({ hasText: '3114' })).toBeVisible();
});

test('indiquer ses sports et demander un programme', async ({ page }) => {
  await page.goto('/coach');
  await page.getByLabel('Sport 1').selectOption('tennis');
  await page.getByRole('button', { name: 'Ajouter un sport' }).click();
  await page.getByLabel('Sport 2').selectOption('swim');
  await isAccessible(page);
  await page.getByRole('button', { name: 'Enregistrer mes sports' }).click();
  await expect(page.getByText('Calculé par des règles, sans IA')).toBeVisible();
  await expect(page.locator('ol')).toContainText('Tennis :');
  const saved = waitForSave(page);
  await page.getByRole('button', { name: 'Analyser avec l’IA' }).click();
  await expect(page.getByText(/Proposé par qwen2.5:3b, vérifié/)).toBeVisible();
  await saved;
  await isAccessible(page);
  await page.goto('/');
  await expect(page.getByText('Séance conseillée')).toBeVisible();
  await isAccessible(page);
});

test('répondre à une question, écrire sa vision et apprendre', async ({ page }) => {
  await page.goto('/connaissance');
  await page.getByRole('button', { name: 'Répondre' }).first().click();
  await page.getByRole('dialog').getByLabel('Ma réponse aujourd’hui').fill('La franchise.');
  await page.getByRole('dialog').getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByRole('link', { name: '28 déc. 2026' })).toBeVisible();

  await page.getByRole('radio', { name: 'Argent' }).check({ force: true });
  await page.getByText('Repères financiers').click();
  await page.getByRole('button', { name: 'Ajouter un repère' }).click();
  await page.getByRole('dialog').getByLabel('Valeur').fill('4,5');
  await page.getByRole('dialog').getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText('4,5 mois de dépenses')).toBeVisible();

  await page.goto('/vision');
  await page.getByRole('button', { name: 'Écrire' }).first().click();
  await page
    .getByRole('dialog')
    .getByLabel(/La vie que je souhaite/)
    .fill('Plus de temps dehors');
  await page.getByRole('dialog').getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByRole('link', { name: 'Plus de temps dehors' })).toBeVisible();

  await page.goto('/apprentissage');
  await page.getByRole('button', { name: 'Nouvelle fiche' }).click();
  await page.getByRole('dialog').getByLabel('Question ou notion').fill('Capitale du Pérou ?');
  await page.getByRole('dialog').getByLabel('Réponse, avec vos mots').fill('Lima');
  await page.getByRole('dialog').getByRole('button', { name: 'Ajouter la fiche' }).click();
  await page.getByRole('button', { name: 'Voir la réponse' }).click();
  await page.getByRole('button', { name: 'Je savais' }).click();
  await expect(page.getByRole('heading', { name: 'À réviser' })).toBeHidden();

  await page.goto('/');
  await expect(page.getByRole('link', { name: /Plus de temps dehors/ })).toBeVisible();
  await page.goto('/bilan?vue=evolution');
  await expect(page.getByText(/1 vision/)).toBeVisible();
  await isAccessible(page);
});

test('travailler une capacité et raconter une expérience', async ({ page }) => {
  await page.goto('/capacites');
  await page.getByRole('button', { name: 'Patience' }).click();
  await page
    .getByRole('dialog')
    .getByLabel(/Pourquoi la travailler/)
    .fill('Mieux écouter');
  await page.getByRole('dialog').getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText('Pas encore d’observation')).toBeVisible();
  await page.goto('/experiences');
  await page.getByRole('button', { name: 'Raconter une expérience' }).click();
  await page.getByRole('dialog').getByLabel('L’expérience').fill('Premier refuge');
  await page.getByRole('dialog').getByRole('button', { name: 'Enregistrer' }).click();
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Mes expériences' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Ce que je travaille' })).toBeVisible();
  await isAccessible(page);
});

for (const [hour, title, label] of [
  ['07', 'Votre matin', 'Sommeil'],
  ['13', 'Votre journée jusqu’ici', 'Pas'],
  ['20', 'Le bilan de votre journée', 'Pas'],
] as const) {
  test(`récapitulatif rédigé seul à ${hour} h`, async ({ page }) => {
    await page.clock.setFixedTime(new Date(`2026-12-28T${hour}:00:00Z`));
    const calls: string[] = [];
    page.on('request', (request) => {
      if (request.url().endsWith('/assistant/briefing')) calls.push(request.postData() ?? '');
    });
    const saved = waitForSave(page);
    await page.goto('/');
    const card = page.locator('section', { has: page.getByRole('heading', { name: title }) });
    await expect(card.getByText(label, { exact: true })).toBeVisible();
    await expect(card.getByText(/^Pour (la suite|ce soir)/)).toBeVisible();
    await expect(card.getByText(/Rédigé par/)).toBeVisible();
    await saved;
    await isAccessible(page);
    expect(calls).toHaveLength(1);
    expect(calls[0]!.replace('"moment"', '')).not.toMatch(/\d/);
    // Rien de nouveau : la visite suivante relit le texte sans solliciter le modèle.
    await page.reload();
    await expect(card.getByText(/Rédigé par/)).toBeVisible();
    await page.waitForTimeout(500);
    expect(calls).toHaveLength(1);
  });
}

test('le partenaire retient une phrase, qui reste effaçable', async ({ page }) => {
  await createSituation(page);
  await page.getByRole('switch', { name: /Partager cet écrit/ }).click();
  await page.getByRole('button', { name: /^M’interroger/ }).click();
  await expect(page.getByText('Retenu pour vos prochains échanges')).toBeVisible();
  await page.getByRole('link', { name: 'Voir ou effacer mes souvenirs' }).click();
  const memory = page.getByRole('link', { name: /On m’en veut sûrement.*(Objectif|Valeur|Peur)/ });
  await expect(memory).toBeVisible();
  await isAccessible(page);
  await memory.click();
  await page.getByRole('button', { name: 'Supprimer', exact: true }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'Supprimer' }).click();
  await expect(page).toHaveURL('/memoire');
  await expect(page.getByRole('link', { name: /Un désaccord/ }).first()).toBeVisible();
  await expect(memory).toBeHidden();
});
