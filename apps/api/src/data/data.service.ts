import { ConflictException, Inject, Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma.service.js';
import type { ImportInput, RecordsInput, StateInput } from './schemas.js';

/** Chaque méthode exige le compte et filtre dessus : aucune requête ne porte sur tous les comptes. */
@Injectable()
export class DataService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async readAll(userId: string) {
    const [records, imports, connections, state] = await Promise.all([
      // Les tracés, volumineux, se chargent séance par séance.
      this.prisma.healthRecord.findMany({
        where: { userId, kind: { not: 'samples' } },
        select: { source: true, kind: true, key: true, data: true },
      }),
      this.prisma.sourceImport.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        distinct: ['source'],
        select: { source: true, fileName: true, createdAt: true },
      }),
      this.prisma.providerConnection.findMany({
        where: { userId, lastSyncAt: { not: null } },
        select: { provider: true, lastSyncAt: true },
      }),
      this.readState(userId),
    ]);
    const syncs = connections.map(({ provider, lastSyncAt }) => ({ source: provider, lastSyncAt }));
    return { records, imports, syncs, state };
  }

  async readSamples(userId: string, source: string, key: string) {
    const record = await this.prisma.healthRecord.findUnique({
      where: { userId_kind_source_key: { userId, kind: 'samples', source, key } },
    });
    return record?.data ?? [];
  }

  /**
   * Une source décrit parfois la même mesure par son API et par un fichier, plus ou moins complets : une
   * valeur absente n'efface pas une valeur déjà connue.
   */
  async writeRecords(userId: string, { source, records }: RecordsInput) {
    // PostgreSQL refuse qu'une même ligne soit mise à jour deux fois par une seule requête.
    const unique = new Map(records.map((record) => [`${record.kind}:${record.key}`, record]));
    const payload = JSON.stringify([...unique.values()]);
    await this.prisma.$executeRaw`
      INSERT INTO health_records (user_id, source, kind, key, data)
      SELECT ${userId}::uuid, ${source}, item->>'kind', item->>'key', item->'data'
      FROM jsonb_array_elements(${payload}::jsonb) AS item
      ON CONFLICT (user_id, kind, source, key)
      DO UPDATE SET
        data = CASE
          WHEN EXCLUDED.kind = 'samples' THEN EXCLUDED.data
          ELSE health_records.data || jsonb_strip_nulls(EXCLUDED.data)
        END,
        updated_at = now()`;
  }

  async recordImport(userId: string, input: ImportInput) {
    await this.prisma.sourceImport.create({ data: { userId, ...input } });
  }

  async deleteSource(userId: string, source: string) {
    await this.prisma.$transaction([
      this.prisma.healthRecord.deleteMany({ where: { userId, source } }),
      this.prisma.sourceImport.deleteMany({ where: { userId, source } }),
    ]);
  }

  /** Écrit seulement si l'appareil est parti de la dernière version ; sinon la lui renvoie. */
  async writeState(userId: string, { revision, data }: StateInput) {
    const next = { revision: revision + 1, data: data as Prisma.InputJsonObject };
    if (revision === 0) {
      const { count } = await this.prisma.userState.createMany({
        data: [{ userId, ...next }],
        skipDuplicates: true,
      });
      if (count === 1) return { revision: next.revision };
    } else {
      const { count } = await this.prisma.userState.updateMany({
        where: { userId, revision },
        data: next,
      });
      if (count === 1) return { revision: next.revision };
    }
    throw new ConflictException({ code: 'conflict', state: await this.readState(userId) });
  }

  private async readState(userId: string) {
    const state = await this.prisma.userState.findUnique({ where: { userId } });
    return { revision: state?.revision ?? 0, data: state?.data ?? null };
  }
}
