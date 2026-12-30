/** Nombre saisi à la française ou à l'anglaise. `null` si la saisie n'est pas un nombre. */
export function parseNumber(text: string): number | null {
  const normalized = text
    .trim()
    .replace(/[\s\u00A0\u202F]/g, '')
    .replace(',', '.');
  return /^-?\d+(\.\d+)?$/.test(normalized) ? Number(normalized) : null;
}

const MAX_CENTS = 1_000_000_00;

/** Montant en centimes, avec ou sans « € ». `null` s'il est illisible, négatif ou démesuré. */
export function parseMoney(text: string): number | null {
  const euros = parseNumber(text.replace('€', ''));
  if (euros === null || euros < 0) return null;
  const cents = Math.round(euros * 100);
  return cents <= MAX_CENTS ? cents : null;
}

/** Texte comparable dans une recherche : sans casse, accents ni ligatures. */
export function searchable(text: string): string {
  return text
    .toLowerCase()
    .replaceAll('œ', 'oe')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '');
}
