import { zonedTimeToInstant } from '@health/analytics';
import type { Collector } from './collector';
import { instantKey } from './collector';

export function parseCsv(text: string): string[][] {
  const content = text.replace(/^\uFEFF/, '');
  const header = content.slice(0, content.indexOf('\n') + 1 || undefined);
  const separator = [';', '\t', ','].reduce((best, candidate) =>
    header.split(candidate).length > header.split(best).length ? candidate : best,
  );
  const rows: string[][] = [[]];
  let cell = '';
  let isQuoted = false;
  for (let index = 0; index < content.length; index += 1) {
    const character = content[index]!;
    if (isQuoted) {
      if (character !== '"') cell += character;
      else if (content[index + 1] === '"') cell += content[(index += 1)];
      else isQuoted = false;
    } else if (character === '"') isQuoted = true;
    else if (character === separator || character === '\n') {
      rows.at(-1)!.push(cell.trim());
      cell = '';
      if (character === '\n') rows.push([]);
    } else cell += character;
  }
  rows.at(-1)!.push(cell.trim());
  return rows.filter((row) => row.some(Boolean));
}

const normalize = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

/** Colonnes en anglais et en français. L'ordre compte : « Fat-free Body Weight » n'est pas le poids. */
const COLUMNS = {
  weightKg: /^(body )?weight|^poids/,
  bodyFatPercent: /^body fat|^(masse|graisse) (grasse|corporelle)|^taux de (masse )?grai?ss/,
  muscleMassKg: /^muscle mass|^masse musculaire/,
  waterPercent: /^body water|^eau/,
  boneMassKg: /^bone|^(masse )?oss/,
  visceralFat: /^visceral|^graisse viscerale/,
} as const;

const POUND = 0.45359237;

function readNumber(cell: string | undefined): number | null {
  const match = /^-?\d+(?:[.,]\d+)?/.exec(cell ?? '');
  return match ? Number(match[0].replace(',', '.')) : null;
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

function readDate(text: string, isMonthFirst: boolean): string | null {
  const iso = /(\d{4})[-./](\d{1,2})[-./](\d{1,2})/.exec(text);
  const local = /(\d{1,2})[-./](\d{1,2})[-./](\d{4})/.exec(text);
  const named = /([a-z]{3})[a-z]*\.? (\d{1,2}),? (\d{4})/i.exec(text);
  const [year, month, day] = iso
    ? [iso[1], iso[2], iso[3]]
    : local
      ? [local[3], local[isMonthFirst ? 1 : 2], local[isMonthFirst ? 2 : 1]]
      : named
        ? [named[3], String(MONTHS.indexOf(named[1]!.toLowerCase()) + 1), named[2]]
        : [];
  if (!year || !month || !day) return null;
  const date = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
  const time = Date.parse(date);
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(date) ? date : null;
}

function readMinutes(text: string): number | null {
  const match = /(\d{1,2}):(\d{2})(?::\d{2})?\s*([ap]m)?/i.exec(text);
  if (!match) return null;
  const isPm = match[3]?.toLowerCase() === 'pm';
  const hours = match[3] ? (Number(match[1]) % 12) + (isPm ? 12 : 0) : Number(match[1]);
  return hours * 60 + Number(match[2]);
}

/** Pesées exportées par RENPHO, ou tout tableau ayant une date et un poids. */
export function readScaleCsv(text: string, name: string, collector: Collector, timeZone: string) {
  const [header = [], ...rows] = parseCsv(text);
  const titles = header.map(normalize);
  const find = (pattern: RegExp) => titles.findIndex((title) => pattern.test(title));
  const dateColumn = find(/date|time of|heure de mesure|temps de mesure/);
  const timeColumn = titles.findIndex(
    (title, index) => index !== dateColumn && /^(time|heure)/.test(title),
  );
  const weightColumn = find(COLUMNS.weightKg);
  if (dateColumn === -1 || weightColumn === -1) throw new Error('Colonnes non reconnues');
  const moments = rows.map((row) => `${row[dateColumn] ?? ''} ${row[timeColumn] ?? ''}`);
  // 03/04 est ambigu : le format se déduit de l'ensemble du fichier, jour en premier par défaut.
  const isMonthFirst =
    moments.some((text) => /^\d{1,2}[-./](1[3-9]|2\d|3[01])[-./]/.test(text)) ||
    moments.every((text) => /[ap]m\b/i.test(text));
  const isRenpho = /renpho/i.test(name) || titles.some((title) => title.startsWith('fat-free'));
  let count = 0;
  rows.forEach((row, index) => {
    const value = (key: keyof typeof COLUMNS) => {
      const column = find(COLUMNS[key]);
      const result = readNumber(row[column]);
      const isMass = key === 'weightKg' || key === 'muscleMassKg' || key === 'boneMassKg';
      if (result === null || !isMass) return result;
      if (titles[column]!.includes('%')) return null;
      const isPounds = /\blbs?\b/.test(`${titles[column]} ${row[column]}`);
      return isPounds ? Math.round(result * POUND * 100) / 100 : result;
    };
    const date = readDate(moments[index]!, isMonthFirst);
    const weightKg = value('weightKg');
    if (!date || !weightKg || weightKg > 500) return;
    const minutes = readMinutes(moments[index]!);
    const measuredAt = zonedTimeToInstant(date, minutes ?? 720, timeZone);
    collector.add(isRenpho ? 'renpho' : 'file', {
      kind: 'body',
      key: instantKey(Date.parse(measuredAt)),
      data: {
        date,
        measuredAt,
        weightKg,
        bodyFatPercent: value('bodyFatPercent'),
        muscleMassKg: value('muscleMassKg'),
        waterPercent: value('waterPercent'),
        boneMassKg: value('boneMassKg'),
        visceralFat: value('visceralFat'),
      },
    });
    count += 1;
  });
  if (!count) throw new Error('Aucune pesée lisible');
}
