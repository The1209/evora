/** Nombre saisi à la française ou à l'anglaise. `null` si la saisie n'est pas un nombre. */
export function parseNumber(text: string): number | null {
  const normalized = text
    .trim()
    .replace(/[\s\u00A0\u202F]/g, '')
    .replace(',', '.');
  return /^-?\d+(\.\d+)?$/.test(normalized) ? Number(normalized) : null;
}

/** Texte comparable dans une recherche : sans casse, accents ni ligatures. */
export function searchable(text: string): string {
  return text
    .toLowerCase()
    .replaceAll('œ', 'oe')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '');
}
