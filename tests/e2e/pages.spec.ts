import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, FULL_PAGES, PAGES, test } from './fixtures';

async function checkPage(page: Page, path: string, heading: string) {
  await page.goto(path);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading);
  await checkContent(page);
  // Les sections repliées suivent les mêmes exigences une fois ouvertes.
  const sections = page.locator('main details > summary');
  if (!(await sections.count())) return;
  for (const section of await sections.all()) await section.click();
  await checkContent(page);
}

async function checkContent(page: Page) {
  const text = await page.locator('main').innerText();
  expect(text).not.toMatch(/\bNaN\b|undefined|Infinity|[Dd]émonstration/);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
  // Un bouton sans texte ni icône est invisible à l'œil, même s'il a un nom accessible.
  const emptyButtons = await page
    .locator('button')
    .evaluateAll(
      (buttons) => buttons.filter((item) => !item.textContent && !item.childElementCount).length,
    );
  expect(emptyButtons).toBe(0);
  const tooSmall = await page.evaluate(() => {
    if (!matchMedia('(pointer: coarse)').matches) return [];
    // Un lien au milieu d'un texte suit la ligne ; tout le reste doit se toucher sans viser.
    return [...document.querySelectorAll('main :is(button, summary, select, input, header a)')]
      .filter((item) => !item.matches('[type=checkbox], [type=radio], .sr-only, p *'))
      .map((item) => [item.textContent, item.getBoundingClientRect().height] as const)
      .filter(([, height]) => height > 1 && height < 40);
  });
  expect(tooSmall).toEqual([]);
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(
    violations.map(({ id, nodes }) => ({
      id,
      targets: nodes.map((node) => node.target.join(' ')),
    })),
  ).toEqual([]);
}

for (const [path, heading] of [...PAGES, ...FULL_PAGES]) {
  test(`${path} s'affiche, sans débordement ni défaut d'accessibilité détecté`, ({ page }) =>
    checkPage(page, path, heading));
}

for (const width of [320, 768, 1024]) {
  test(`aucune page ne déborde à ${width} px de large`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    for (const [path, heading] of PAGES) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, path).toBe(0);
    }
  });
}

test.describe('compte sans aucune donnée', () => {
  test.use({ account: 'empty' });
  for (const [path, heading] of PAGES) {
    test(`${path} reste utilisable`, ({ page }) => checkPage(page, path, heading));
  }
});

test('les en-têtes de sécurité sont présents', async ({ request }) => {
  const headers = (await request.get('/')).headers();
  expect(headers['content-security-policy']).toContain("connect-src 'self'");
  expect(headers['x-content-type-options']).toBe('nosniff');
  expect(headers['x-powered-by']).toBeUndefined();
});

test('aucune requête ne part vers un tiers', async ({ page, baseURL }) => {
  const external: string[] = [];
  page.on('request', (request) => {
    if (/^https?:/.test(request.url()) && !request.url().startsWith(baseURL!))
      external.push(request.url());
  });
  for (const path of ['/', '/activite/garmin-garmin-2026-12-26', '/bilan?vue=questions']) {
    await page.goto(path, { waitUntil: 'networkidle' });
  }
  expect(external).toEqual([]);
});

test.describe('adresse inconnue', () => {
  // Le statut 404 attendu s'inscrit dans la console.
  test.use({ allowsFailedRequests: true });
  test('mène à une page utile', async ({ page }) => {
    await page.goto('/inconnu');
    await page.getByRole('link', { name: 'Revenir au tableau de bord' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Alex');
  });
});
