/** Lecture prudente d'un JSON externe : ce qui est absent ou inattendu donne `null`, jamais une valeur devinée. */
export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export const read = (value: unknown, ...path: string[]) =>
  path.reduce<unknown>((item, key) => (isRecord(item) ? item[key] : undefined), value);

export const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

export const text = (value: unknown) => (typeof value === 'string' && value ? value : null);

/** Nombre positif. Google écrit ses entiers sous forme de texte. */
export function number(value: unknown): number | null {
  const parsed = typeof value === 'string' && value.trim() ? Number(value) : value;
  return typeof parsed === 'number' && Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

export const minutes = (seconds: unknown) => Math.round((number(seconds) ?? 0) / 60);

/** Garmin écrit l'heure UTC sans indiquer le fuseau, ou un décalage sans deux-points. */
export function toInstant(value: unknown): string | null {
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  const time =
    typeof value === 'number'
      ? value
      : Date.parse(
          /(z|[+-]\d{2}:?\d{2})$/i.test(value)
            ? value.replace(/([+-]\d{2})(\d{2})$/, '$1:$2')
            : `${value.trim().replace(' ', 'T')}Z`,
        );
  const date = new Date(time);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}
