import {
  test as base,
  expect,
  request as apiRequest,
  type APIRequestContext,
  type Cookie,
  type Page,
} from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { FOODS } from '../../apps/web/src/data/foods';
import { INITIAL_STATE } from '../../apps/web/src/data/user-store';
import { addDays } from '../../packages/analytics/src/index';
import { buildTestDataset, toImports } from '../../packages/test-data/src/index';

const TODAY = '2026-12-28';
export const PASSWORD = 'sentier des crêtes';
export const newEmail = () => `${randomUUID()}@example.test`;

const dataset = buildTestDataset(TODAY, FOODS);
const { firstName, birthDate, sex, heightCm, maxHeartRate } = dataset.profile;
const recent = addDays(TODAY, -120);
export const PROFILE = { birthDate, sex, heightCm, maxHeartRate };
const EMPTY_STATE = {
  ...INITIAL_STATE,
  settings: { ...INITIAL_STATE.settings, profile: PROFILE },
};
const BUDGET = {
  budgetRecurring: [
    { id: 'paie', kind: 'income', label: 'Salaire', amountCents: 210_000, category: null },
    { id: 'loyer', kind: 'expense', label: 'Loyer', amountCents: 72_000, category: 'housing' },
  ].map((item) => ({ ...item, from: '2026-08', until: null })),
  budgetMovements: ['2026-09', '2026-10', '2026-11', '2026-12'].flatMap((month) => [
    {
      id: `courses-${month}`,
      date: `${month}-08`,
      kind: 'expense',
      label: 'Courses',
      amountCents: 31_250,
      category: 'groceries',
      goalId: null,
    },
    ...(month === '2026-12'
      ? []
      : [
          {
            id: `epargne-${month}`,
            date: `${month}-05`,
            kind: 'deposit',
            label: 'Versement',
            amountCents: 20_000,
            category: null,
            goalId: 'voyage',
          },
        ]),
  ]),
  savingsGoals: [
    {
      id: 'voyage',
      name: 'Voyage',
      monthlyCents: 20_000,
      targetCents: 200_000,
      startCents: 0,
      deadline: '2027-07',
    },
  ],
};
const FULL_STATE = {
  ...EMPTY_STATE,
  entries: {
    ...INITIAL_STATE.entries,
    meals: dataset.meals.filter((meal) => meal.date >= recent),
    water: dataset.days
      .filter((day) => day.date >= recent && day.hydrationMl !== null)
      .map((day) => ({ id: `eau-${day.date}`, date: day.date, ml: day.hydrationMl! })),
    drinks: dataset.days
      .filter((day) => day.alcoholUnits !== null)
      .map((day) => ({ id: `verre-${day.date}`, date: day.date, units: day.alcoholUnits! })),
    labResults: dataset.labResults,
    bloodPressure: dataset.bloodPressure,
    goals: dataset.goals,
    symptoms: dataset.symptoms,
    care: dataset.care,
    ...BUDGET,
  },
};

interface TestAccount {
  api: APIRequestContext;
  cookies: Cookie[];
  state: object;
}

async function createAccount(origin: string, isFull: boolean): Promise<TestAccount> {
  const api = await apiRequest.newContext({ baseURL: origin, extraHTTPHeaders: { origin } });
  const send = async (path: string, data: object) =>
    expect((await api.post(`/api/${path}`, { data })).ok(), path).toBe(true);
  await send('auth/register', { firstName, email: newEmail(), password: PASSWORD });
  if (isFull) {
    for (const { source, records } of toImports(dataset)) {
      // Les tracés des dernières séances suffisent aux tests.
      const kept = records.filter(
        (record) => record.kind !== 'samples' || record.key >= 'garmin-2026-12',
      );
      for (let index = 0; index < kept.length; index += 500) {
        await send('data/records', { source, records: kept.slice(index, index + 500) });
      }
      await send('data/imports', { source, fileName: `${source}.zip` });
    }
  }
  const { cookies } = await api.storageState();
  return { api, cookies, state: isFull ? FULL_STATE : EMPTY_STATE };
}

/**
 * Horloge figée au lundi 28 décembre 2026, 10 h à Paris ; toute erreur console fait échouer le test.
 * `account` : compte rempli de mesures de test, compte vide, ou aucun compte.
 */
export const test = base.extend<
  { account: 'full' | 'empty' | 'none'; allowsFailedRequests: boolean },
  { accountOf: (isFull: boolean) => Promise<TestAccount> }
>({
  account: ['full', { option: true }],
  allowsFailedRequests: [false, { option: true }],
  accountOf: [
    async ({}, provide) => {
      // Un compte par processus de test, remis à son état de départ avant chaque test.
      const accounts = new Map<boolean, Promise<TestAccount>>();
      await provide((isFull) => {
        const existing = accounts.get(isFull) ?? createAccount('http://localhost:3200', isFull);
        accounts.set(isFull, existing);
        return existing;
      });
    },
    { scope: 'worker' },
  ],
  page: async ({ page, context, account, accountOf, allowsFailedRequests }, provide) => {
    if (account !== 'none') {
      const { api, cookies, state } = await accountOf(account === 'full');
      const { revision } = (await (await api.get('/api/data')).json()).state;
      await api.post('/api/entries/delete-all', { data: {} });
      const reset = await api.put('/api/data/state', { data: { revision, data: state } });
      expect(reset.ok()).toBe(true);
      await context.addCookies(cookies);
    }
    const errors: string[] = [];
    page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
    page.on('pageerror', (error) => errors.push(error.message));
    await page.clock.setFixedTime(new Date('2026-12-28T09:00:00Z'));
    await provide(page);
    const isExpected = (text: string) => allowsFailedRequests && /status of 4\d\d/.test(text);
    expect(errors.filter((text) => !isExpected(text))).toEqual([]);
  },
});

export { expect };

/** Attend que la dernière saisie soit enregistrée dans le compte. */
export const waitForSave = (page: Page) =>
  page.waitForResponse((response) => response.url().endsWith('/api/data/state') && response.ok());

export const PAGES = [
  ['/', 'Bonjour Alex'],
  ['/forme', 'Ma forme'],
  ['/coach', 'Coach sportif'],
  ['/assistant', 'Partenaire de réflexion'],
  ['/budget', 'Mon budget'],
  ['/journal', 'Journal'],
  ['/reflexions', 'Mes réflexions'],
  ['/connaissance', 'Me connaître'],
  ['/vision', 'Ma vision'],
  ['/capacites', 'Mes capacités'],
  ['/apprentissage', 'Apprentissage'],
  ['/experiences', 'Expériences'],
  ['/memoire', 'Ma mémoire'],
  ['/bilan', 'Mon bilan'],
  ['/bilan?vue=mois', 'Mon bilan'],
  ['/activite', 'Activité & Sport'],
  ['/sommeil', 'Sommeil'],
  ['/recuperation', 'Récupération'],
  ['/nutrition', 'Nutrition'],
  ['/composition', 'Composition corporelle'],
  ['/sante', 'Santé & Analyses'],
  ['/evolutions', 'Évolutions'],
  ['/objectifs', 'Objectifs'],
  ['/sources', 'Sources de données'],
  ['/sources/ajouter', 'Importer des données'],
  ['/parametres', 'Paramètres'],
  ['/notifications', 'Notifications'],
] as const;

export const FULL_PAGES = [
  ['/activite/garmin-garmin-2026-12-26', 'Trail en forêt'],
  ['/sources/garmin', 'Garmin'],
] as const;

/** Parcours complet d'inscription, profil compris. */
export async function register(page: Page, email: string, firstName = 'Camille') {
  await page.goto('/inscription');
  await page.getByLabel('Prénom').fill(firstName);
  await page.getByLabel('Adresse e-mail').fill(email);
  await page.getByLabel('Mot de passe', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Créer mon compte' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(`Bienvenue ${firstName}`);
  await page.getByLabel('Date de naissance').fill('1991-04-18');
  await page.getByLabel('Taille (cm)').fill('181');
  await page.getByLabel(/^Sexe/).selectOption('male');
  const saved = waitForSave(page);
  await page.getByRole('button', { name: 'Continuer' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(`Bonjour ${firstName}`);
  await saved;
}
