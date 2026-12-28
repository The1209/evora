const DECIMAL = [1, 2, 2.5, 5, 10];
const HOURS = [0.25, 0.5, 1, 2, 3, 4, 6, 12, 24];
const MINUTES = [5, 10, 15, 30, 60, 120, 180, 300, 600, 1200, 3000, 6000];

export type TickUnit = 'decimal' | 'hours' | 'minutes';

/** Graduations rondes couvrant les valeurs, au plus six. */
export function niceTicks(
  values: readonly number[],
  startsAtZero: boolean,
  unit: TickUnit = 'decimal',
): number[] {
  if (values.length === 0) return [0, 1];
  let min = Math.min(...values);
  let max = Math.max(...values);
  if (startsAtZero) [min, max] = [Math.min(0, min), Math.max(0, max)];
  if (min === max) max = min + (Math.abs(min) || 1) * 0.1;
  const rough = (max - min) / 4;
  let step: number | undefined;
  if (unit !== 'decimal')
    step = (unit === 'hours' ? HOURS : MINUTES).find((candidate) => candidate >= rough * 0.99);
  if (step === undefined) {
    const magnitude = 10 ** Math.floor(Math.log10(rough));
    step = DECIMAL.find((candidate) => candidate * magnitude >= rough * 0.99)! * magnitude;
  }
  const first = Math.floor(min / step + 1e-9);
  const last = Math.ceil(max / step - 1e-9);
  // Multiplication puis arrondi : évite les 0,30000000000000004.
  return Array.from({ length: last - first + 1 }, (_, index) =>
    Number(((first + index) * step).toFixed(6)),
  );
}
