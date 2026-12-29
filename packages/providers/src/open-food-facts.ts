import { list, number, read, text } from '@health/imports';
import type { Intake, Product } from '@health/types';
import { parseJson, ProviderError, send, type Fetch } from './client';

const FIELDS = 'code,product_name,product_name_fr,brands,serving_quantity,nutriments';
/** Open Food Facts demande à chaque application de s'identifier ; aucune donnée personnelle. */
const HEADERS = { 'user-agent': 'application-suivi-nutrition/1.0' };
const MAX_RESULTS = 20;

async function get(fetch: Fetch, url: string, query: Record<string, string | number>) {
  const response = await send(fetch, url, { query: { fields: FIELDS, ...query } }, HEADERS);
  if (response.status === 404) return null;
  if (response.status === 429) throw new ProviderError('rate_limited');
  if (!response.ok) throw new ProviderError('unavailable');
  return parseJson(await response.text());
}

/** Valeur pour 100 g, ou `null` si elle est absente ou impossible. */
function amount(product: unknown, name: string, max: number): number | null {
  const value = number(read(product, 'nutriments', `${name}_100g`));
  return value !== null && value >= 0 && value <= max ? value : null;
}

/** Fiche remplie par des bénévoles : sans nom ou sans énergie plausible, elle est écartée. */
function toProduct(item: unknown): Product | null {
  const code = String(read(item, 'code') ?? '');
  const name = (text(read(item, 'product_name_fr')) ?? text(read(item, 'product_name')))?.trim();
  const kcal = amount(item, 'energy-kcal', 900);
  if (!/^\d{4,24}$/.test(code) || !name || kcal === null) return null;
  // Une liste depuis la recherche (« xx:Yoplait »), un texte depuis la fiche du produit.
  const brands = read(item, 'brands');
  const brand = String((Array.isArray(brands) ? brands[0] : brands) ?? '')
    .split(',')[0]!
    .replace(/^[a-z]{2}:/, '')
    .trim();
  const per100g: Intake = {
    kcal,
    protein: amount(item, 'proteins', 100),
    carbs: amount(item, 'carbohydrates', 100),
    fat: amount(item, 'fat', 100),
    fiber: amount(item, 'fiber', 100),
    sugar: amount(item, 'sugars', 100),
  };
  const portion = number(read(item, 'serving_quantity'));
  const hasBrand = brand && !name.toLowerCase().includes(brand.toLowerCase());
  return {
    id: `off-${code}`,
    name: (hasBrand ? `${name}, ${brand}` : name).slice(0, 120),
    per100g,
    portionGrams: portion && portion >= 1 && portion <= 5000 ? portion : null,
  };
}

/** Cherche un nom, ou un produit précis si le texte est un code-barres. */
export async function findProducts(fetch: Fetch, query: string): Promise<Product[]> {
  const code = query.replaceAll(/\s/g, '');
  const items = /^\d{8,14}$/.test(code)
    ? [
        read(
          await get(fetch, `https://world.openfoodfacts.org/api/v2/product/${code}`, {}),
          'product',
        ),
      ]
    : list(
        read(
          await get(fetch, 'https://search.openfoodfacts.org/search', {
            q: query.replaceAll(/[^\p{L}\p{N}\s'’-]/gu, ' '),
            langs: 'fr',
            page_size: MAX_RESULTS,
          }),
          'hits',
        ),
      );
  return items.flatMap((item) => toProduct(item) ?? []);
}
