import type { Product } from '@health/types';
import { callApi } from './api';

/** Produits d'Open Food Facts, ou un message si la recherche a échoué. */
export async function searchProducts(
  query: string,
): Promise<{ products: Product[]; error: null } | { products: null; error: string }> {
  const result = await callApi<{ products: Product[] }>('POST', 'foods/search', { query });
  if (result.isOk) return { products: result.data.products, error: null };
  const isBusy = ['too_many_requests', 'provider_rate_limited'].includes(result.code);
  return {
    products: null,
    error: isBusy
      ? 'Trop de recherches à la suite. Réessayez dans une minute.'
      : 'Open Food Facts ne répond pas. Réessayez, ou saisissez les valeurs à la main.',
  };
}
