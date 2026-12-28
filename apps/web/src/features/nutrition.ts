import type { Intake } from '@health/types';
import { SERIES_COLORS } from '@health/ui';
import type { Formatter } from '@/lib/format';

const MACROS = [
  ['Protéines', 'protein', 4],
  ['Glucides', 'carbs', 4],
  ['Lipides', 'fat', 9],
] as const;

/** Part d'énergie de chaque macronutriment ; vide s'il en manque un, car les parts seraient fausses. */
export function macroSegments(intake: Intake, format: Formatter) {
  const segments = MACROS.flatMap(([label, key, kcal], index) => {
    const grams = intake[key];
    if (grams === null) return [];
    return [
      {
        key: label,
        label,
        value: grams * kcal,
        display: format.text('grams', grams),
        color: SERIES_COLORS[index]!,
      },
    ];
  });
  return segments.length === MACROS.length ? segments : [];
}
