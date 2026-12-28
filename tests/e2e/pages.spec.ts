import AxeBuilder from '@axe-core/playwright';
import { enterDemo, expect, PAGES, test } from './fixtures';

for (const [path, heading] of PAGES) {
  test(`${path} s'affiche, sans débordement ni défaut d'accessibilité détecté`, async ({
    page,
  }) => {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading);
    await expect(page.getByText('Toutes les mesures sont fictives.')).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(
      violations.map(({ id, nodes }) => ({
        id,
        targets: nodes.map((node) => node.target.join(' ')),
      })),
    ).toEqual([]);
  });
}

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
  for (const path of ['/', '/activite/demo-2026-12-26', '/bilan?vue=questions']) {
    await page.goto(path, { waitUntil: 'networkidle' });
  }
  expect(external).toEqual([]);
});

test('une adresse inconnue mène à une page utile', async ({ browser, baseURL }) => {
  // Page neuve : le statut 404 attendu s'inscrit dans la console.
  const context = await browser.newContext({ baseURL });
  await enterDemo(context, baseURL!);
  const page = await context.newPage();
  await page.goto('/inconnu');
  await page.getByRole('link', { name: 'Revenir au tableau de bord' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Alex');
  await context.close();
});
