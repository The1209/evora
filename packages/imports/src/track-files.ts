import { dayKeyInTimeZone, summarizeTrack, type TrackPoint } from '@health/analytics';
import type { SourceId, Sport } from '@health/types';
import type { Collector } from './collector';
import { createXmlScanner, decodeXml, readAttributes } from './xml';

export const isGarmin = (text: string) => /garmin|connect api|fenix|fēnix|forerunner/i.test(text);

const sourceOf = (author: string): SourceId =>
  isGarmin(author) ? 'garmin' : /strava/i.test(author) ? 'strava' : 'file';

export function sportFromLabel(label: string): Sport {
  const text = label.toLowerCase();
  const rules: [RegExp, Sport][] = [
    // « Motorcycle » ou « water skiing » ne sont ni du vélo ni du ski.
    [/motor|jet.?ski|water.?ski|roller.?ski/, 'other'],
    [/trail/, 'trail'],
    [/run|course/, 'run'],
    [/bik|cycl|ride|spinning|vélo|velo/, 'ride'],
    [/hik|randonn/, 'hike'],
    [/walk|marche/, 'walk'],
    [/swim|natation/, 'swim'],
    [/ski|snowboard/, 'ski'],
    [/strength|muscu|weight/, 'strength'],
    [/soccer|football|basketball|handball|rugby|volleyball|hockey/, 'team'],
  ];
  return rules.find(([pattern]) => pattern.test(text))?.[1] ?? 'other';
}

interface TrackFile {
  sport: string;
  title: string;
  points: TrackPoint[];
  /** Totaux écrits par l'appareil, préférés aux valeurs recalculées. */
  seconds: number | null;
  kcal: number | null;
}

const emptyTrack = (): TrackFile => ({
  sport: '',
  title: '',
  points: [],
  seconds: null,
  kcal: null,
});
const emptyPoint = (): TrackPoint => ({
  time: NaN,
  latitude: null,
  longitude: null,
  altitudeMeters: null,
  heartRate: null,
  distanceMeters: null,
});
const toNumber = (text: string | undefined) => {
  const value = text?.trim() ? Number(text) : NaN;
  return Number.isFinite(value) ? value : null;
};

/** GPX et TCX partagent la même lecture : seules les balises diffèrent. */
export function readTrackFile(collector: Collector, timeZone: string) {
  const tracks: TrackFile[] = [];
  const path: string[] = [];
  let track = emptyTrack();
  let point = emptyPoint();
  let author = '';
  const scan = createXmlScanner((tag) => {
    if (!tag.isClosing) {
      if (tag.name === 'gpx') author += readAttributes(tag.source).creator ?? '';
      if (tag.name === 'trk' || tag.name === 'Activity') {
        track = { ...emptyTrack(), sport: readAttributes(tag.source).Sport ?? '' };
        tracks.push(track);
      }
      if (tag.name === 'trkpt' || tag.name === 'Trackpoint') {
        const { lat, lon } = readAttributes(tag.source);
        point = { ...emptyPoint(), latitude: toNumber(lat), longitude: toNumber(lon) };
      }
      if (!tag.isSelfClosing) path.push(tag.name);
      return;
    }
    path.pop();
    const parent = path.at(-1);
    const value = toNumber(tag.text);
    switch (tag.name) {
      case 'time':
      case 'Time':
        point.time = Date.parse(tag.text.trim());
        break;
      case 'ele':
      case 'AltitudeMeters':
        point.altitudeMeters = value;
        break;
      case 'hr':
        point.heartRate = value;
        break;
      case 'Value':
        if (parent === 'HeartRateBpm') point.heartRate = value;
        break;
      case 'LatitudeDegrees':
        point.latitude = value;
        break;
      case 'LongitudeDegrees':
        point.longitude = value;
        break;
      case 'DistanceMeters':
        if (parent === 'Trackpoint') point.distanceMeters = value;
        break;
      case 'TotalTimeSeconds':
        track.seconds = (track.seconds ?? 0) + (value ?? 0);
        break;
      case 'Calories':
        track.kcal = (track.kcal ?? 0) + (value ?? 0);
        break;
      case 'type':
        if (parent === 'trk') track.sport = tag.text;
        break;
      case 'name':
        if (parent === 'trk') track.title = decodeXml(tag.text);
        break;
      case 'Name':
        author += ` ${tag.text}`;
        break;
      case 'trkpt':
      case 'Trackpoint':
        if (Number.isFinite(point.time)) track.points.push(point);
    }
  });
  return (chunk: Uint8Array, isFinal: boolean) => {
    scan(chunk, isFinal);
    if (!isFinal) return;
    const dated = tracks.filter((item) => item.points.length > 1);
    if (!dated.length) throw new Error('Aucun point daté');
    for (const { points, ...file } of dated) {
      const [first, last] = [points[0]!.time, points.at(-1)!.time];
      const { samples, ...summary } = summarizeTrack(points);
      collector.addActivity(
        sourceOf(author),
        {
          ...summary,
          sport: sportFromLabel(`${file.sport} ${file.title}`),
          title: file.title,
          date: dayKeyInTimeZone(new Date(first), timeZone),
          startAt: new Date(first).toISOString(),
          durationSeconds: Math.round(file.seconds ?? (last - first) / 1000),
          activeKcal: file.kcal,
          vo2Max: null,
        },
        { samples, ...summary },
      );
    }
  };
}
