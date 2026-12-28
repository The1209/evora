import type { HealthRecord, SourceId } from '@health/types';
import { Gunzip, Unzip, UnzipInflate } from 'fflate';
import { readAppleHealth } from './apple-health';
import { Collector } from './collector';
import { readFit } from './fit';
import { isGarminWellnessFile, readGarminWellness } from './garmin';
import { readScaleCsv } from './scale-csv';
import { readTrackFile } from './track-files';

export { Collector, instantKey, SPORT_TITLES } from './collector';
export * from './json';
export { sportFromLabel } from './track-files';

/** Extensions proposées par le sélecteur de fichiers. */
export const ACCEPTED_FILES = '.zip,.gz,.xml,.fit,.gpx,.tcx,.csv,.json';

export interface ImportOutcome {
  sources: { source: SourceId; records: HealthRecord[] }[];
  /** Fichiers reconnus mais illisibles. */
  unreadable: string[];
}

/** Un fichier lu en entier en mémoire ne peut pas dépasser cette taille, même dans une archive. */
const MAX_FILE_BYTES = 200 * 1024 * 1024;
const MAX_ARCHIVE_DEPTH = 3;

type Sink = (chunk: Uint8Array, isFinal: boolean) => void;

function whole(read: (bytes: Uint8Array) => void): Sink {
  const chunks: Uint8Array[] = [];
  let size = 0;
  return (chunk, isFinal) => {
    size += chunk.length;
    if (size > MAX_FILE_BYTES) throw new Error('Fichier trop volumineux');
    chunks.push(chunk);
    if (!isFinal) return;
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const part of chunks) {
      bytes.set(part, offset);
      offset += part.length;
    }
    read(bytes);
  };
}

const decode = (bytes: Uint8Array) => new TextDecoder().decode(bytes);

/** Choisit la lecture d'après le nom. `null` : fichier sans rapport avec la santé. */
function openFile(
  path: string,
  collector: Collector,
  timeZone: string,
  depth: number,
): Sink | null {
  const name = path.split('/').at(-1)!;
  if (name.startsWith('.') || path.includes('__MACOSX/')) return null;
  const extension = name.split('.').at(-1)!.toLowerCase();
  switch (extension) {
    case 'zip':
      return depth < MAX_ARCHIVE_DEPTH ? openArchive(collector, timeZone, depth + 1) : null;
    case 'gz': {
      // L'archive Strava compresse chaque séance : seance.fit.gz.
      const inner = openFile(path.slice(0, -3), collector, timeZone, depth);
      if (!inner) return null;
      const gunzip = new Gunzip(inner);
      return (chunk, isFinal) => gunzip.push(chunk, isFinal);
    }
    case 'xml':
      // Le second fichier d'Apple reprend les mêmes mesures au format CDA.
      return /_cda\.xml$/i.test(name) ? null : readAppleHealth(collector);
    case 'fit':
      return whole((bytes) => readFit(bytes, collector, timeZone));
    case 'gpx':
      // Tracés des séances déjà présentes dans l'export Apple Santé.
      return path.includes('workout-routes/') ? null : readTrackFile(collector, timeZone);
    case 'tcx':
      return readTrackFile(collector, timeZone);
    case 'csv':
      // Les archives contiennent des tableaux sans rapport : seul un CSV choisi seul est lu.
      return depth || path.includes('/')
        ? null
        : whole((bytes) => readScaleCsv(decode(bytes), name, collector, timeZone));
    case 'json':
      return isGarminWellnessFile(name)
        ? whole((bytes) => readGarminWellness(JSON.parse(decode(bytes)), collector))
        : null;
    default:
      return null;
  }
}

/** Un fichier illisible est signalé et n'empêche pas la lecture des autres. */
function guard(path: string, sink: Sink, collector: Collector): Sink {
  let hasFailed = false;
  return (chunk, isFinal) => {
    if (hasFailed) return;
    try {
      sink(chunk, isFinal);
    } catch {
      hasFailed = true;
      collector.unreadable.push(path.split('/').at(-1)!);
    }
  };
}

function openArchive(collector: Collector, timeZone: string, depth: number): Sink {
  let entries = 0;
  const unzip = new Unzip((file) => {
    entries += 1;
    const sink = openFile(file.name, collector, timeZone, depth);
    if (!sink) return;
    const read = guard(file.name, sink, collector);
    file.ondata = (error, chunk, isFinal) => {
      if (error) throw error;
      read(chunk, isFinal);
    };
    file.start();
  });
  unzip.register(UnzipInflate);
  return (chunk, isFinal) => {
    unzip.push(chunk, isFinal);
    if (isFinal && !entries) throw new Error('Archive vide ou illisible');
  };
}

/**
 * Lit des fichiers choisis par l'utilisateur, sur son appareil : rien n'est envoyé d'ici. Le contenu
 * n'est pas digne de confiance ; il est de nouveau validé par l'API avant enregistrement.
 */
export async function readHealthFiles(
  files: readonly File[],
  options: { timeZone: string; onProgress?: (ratio: number) => void },
): Promise<ImportOutcome> {
  const collector = new Collector();
  const total = files.reduce((sum, file) => sum + file.size, 0) || 1;
  let done = 0;
  for (const file of files) {
    const path = file.webkitRelativePath || file.name;
    const sink = openFile(path, collector, options.timeZone, 0);
    if (!sink) {
      if (!file.webkitRelativePath) collector.unreadable.push(file.name);
      done += file.size;
      continue;
    }
    const read = guard(path, sink, collector);
    const reader = file.stream().getReader();
    for (;;) {
      const { value, done: isDone } = await reader.read();
      if (isDone) break;
      read(value, false);
      done += value.length;
      options.onProgress?.(done / total);
    }
    read(new Uint8Array(), true);
  }
  return {
    sources: [...collector.sources].map(([source, records]) => ({
      source,
      records: [...records.values()],
    })),
    unreadable: collector.unreadable,
  };
}
