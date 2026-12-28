import { test as base, expect, type BrowserContext } from '@playwright/test';

/** Parcourir l'application sans compte. */
export const enterDemo = (context: BrowserContext, baseURL: string) =>
  context.addCookies([{ name: 'demo', value: '1', url: baseURL }]);

/** Horloge figée au lundi 28 décembre 2026, 10 h à Paris ; toute erreur console fait échouer le test. */
export const test = base.extend<{ isDemo: boolean; allowsFailedRequests: boolean }>({
  isDemo: [true, { option: true }],
  allowsFailedRequests: [false, { option: true }],
  page: async ({ page, context, baseURL, isDemo, allowsFailedRequests }, provide) => {
    if (isDemo) await enterDemo(context, baseURL!);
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

export const PAGES = [
  ['/', 'Bonjour Alex'],
  ['/bilan', 'Mon bilan'],
  ['/activite', 'Activité & Sport'],
  ['/activite/demo-2026-12-26', 'Trail en forêt'],
  ['/sommeil', 'Sommeil'],
  ['/recuperation', 'Récupération'],
  ['/nutrition', 'Nutrition'],
  ['/composition', 'Composition corporelle'],
  ['/sante', 'Santé & Analyses'],
  ['/evolutions', 'Évolutions'],
  ['/objectifs', 'Objectifs'],
  ['/sources', 'Sources de données'],
  ['/sources/garmin', 'Garmin Fenix 7'],
  ['/sources/ajouter', 'Ajouter une source'],
  ['/parametres', 'Paramètres'],
  ['/notifications', 'Notifications'],
] as const;
