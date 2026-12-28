import { NO_MEASURE, type TrackSummary } from '@health/analytics';
import type { ActivityRecord, DailyRecord, HealthRecord, SourceId, Sport } from '@health/types';

export const SPORT_TITLES: Record<Sport, string> = {
  run: 'Course à pied',
  trail: 'Trail',
  ride: 'Vélo',
  hike: 'Randonnée',
  walk: 'Marche',
  swim: 'Natation',
  strength: 'Renforcement',
  ski: 'Ski',
  team: 'Sport collectif',
  other: 'Activité',
};

/** Identifiant stable d'une mesure : son instant, à la seconde. */
export const instantKey = (time: number) =>
  new Date(time).toISOString().slice(0, 19).replaceAll(/[-:]/g, '');

/** Réunit les mesures lues dans tous les fichiers d'un même import, une seule fois chacune. */
export class Collector {
  readonly sources = new Map<SourceId, Map<string, HealthRecord>>();
  /** Fichiers reconnus comme données de santé, mais illisibles. */
  readonly unreadable: string[] = [];

  add(source: SourceId, record: HealthRecord) {
    let records = this.sources.get(source);
    if (!records) this.sources.set(source, (records = new Map()));
    records.set(`${record.kind}:${record.key}`, record);
  }

  /** Complète un jour : une source répartit parfois ses mesures entre plusieurs fichiers. */
  addToDay(source: SourceId, date: string, values: Partial<DailyRecord>) {
    const existing = this.sources.get(source)?.get(`daily:${date}`);
    const data = { ...NO_MEASURE, date, ...(existing?.kind === 'daily' ? existing.data : {}) };
    for (const [key, value] of Object.entries(values)) {
      if (value !== null && value !== undefined) Object.assign(data, { [key]: value });
    }
    this.add(source, { kind: 'daily', key: date, data });
  }

  addActivity(
    source: SourceId,
    data: Omit<ActivityRecord, 'externalId' | 'title'> & { title?: string },
    track?: TrackSummary,
  ) {
    const key = instantKey(Date.parse(data.startAt));
    const title = data.title?.trim().slice(0, 200) || SPORT_TITLES[data.sport];
    this.add(source, { kind: 'activity', key, data: { ...data, externalId: key, title } });
    if (track?.samples.length) this.add(source, { kind: 'samples', key, data: track.samples });
  }
}
