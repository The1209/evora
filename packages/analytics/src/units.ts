interface UnitDefinition {
  dimension: 'mass' | 'length' | 'energy' | 'volume' | 'duration' | 'speed';
  toBase: number;
}

const UNITS = {
  kg: { dimension: 'mass', toBase: 1 },
  g: { dimension: 'mass', toBase: 0.001 },
  lb: { dimension: 'mass', toBase: 0.45359237 },
  m: { dimension: 'length', toBase: 1 },
  cm: { dimension: 'length', toBase: 0.01 },
  km: { dimension: 'length', toBase: 1000 },
  mi: { dimension: 'length', toBase: 1609.344 },
  ft: { dimension: 'length', toBase: 0.3048 },
  kcal: { dimension: 'energy', toBase: 1 },
  kJ: { dimension: 'energy', toBase: 1 / 4.184 },
  ml: { dimension: 'volume', toBase: 1 },
  l: { dimension: 'volume', toBase: 1000 },
  s: { dimension: 'duration', toBase: 1 },
  min: { dimension: 'duration', toBase: 60 },
  h: { dimension: 'duration', toBase: 3600 },
  'm/s': { dimension: 'speed', toBase: 1 },
  'km/h': { dimension: 'speed', toBase: 1 / 3.6 },
} as const satisfies Record<string, UnitDefinition>;

export type Unit = keyof typeof UNITS;

/** Convertit une valeur et refuse les unités de dimensions différentes. */
export function convert(value: number, from: Unit, to: Unit): number {
  if (UNITS[from].dimension !== UNITS[to].dimension) {
    throw new TypeError(`Unités incompatibles : ${from} et ${to}`);
  }
  return (value * UNITS[from].toBase) / UNITS[to].toBase;
}
