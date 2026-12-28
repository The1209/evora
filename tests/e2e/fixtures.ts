import { test as base, expect } from '@playwright/test';

/** Horloge figée au lundi 28 décembre 2026, 10 h à Paris ; toute erreur console fait échouer le test. */
export const test = base.extend({
  page: async ({ page }, provide) => {
    const errors: string[] = [];
    page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
    page.on('pageerror', (error) => errors.push(error.message));
    await page.clock.setFixedTime(new Date('2026-12-28T09:00:00Z'));
    await provide(page);
    expect(errors).toEqual([]);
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
