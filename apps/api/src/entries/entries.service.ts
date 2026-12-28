import { ConflictException, Inject, Injectable } from '@nestjs/common';
import type { PersonalEntry, StoredEntry } from '@health/evolution';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma.service.js';
import type { SaveEntryInput } from './schemas.js';

/** Écrits personnels. Chaque méthode exige le compte et filtre dessus. */
@Injectable()
export class EntriesService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async list(userId: string): Promise<StoredEntry[]> {
    const rows = await this.prisma.personalEntry.findMany({ where: { userId } });
    return rows.map(({ data, revision }) => ({
      entry: data as unknown as PersonalEntry,
      revision,
    }));
  }

  /** N'écrit que si l'appareil est parti de la dernière version ; sinon la lui renvoie. */
  async save(userId: string, { entry, revision }: SaveEntryInput) {
    const data = entry as unknown as Prisma.InputJsonObject;
    const { id } = entry;
    const { count } =
      revision === 0
        ? await this.prisma.personalEntry.createMany({
            data: [{ userId, id, data }],
            skipDuplicates: true,
          })
        : await this.prisma.personalEntry.updateMany({
            where: { userId, id, revision },
            data: { data, revision: revision + 1 },
          });
    if (count === 1) return { revision: revision + 1 };
    const current = await this.prisma.personalEntry.findUnique({
      where: { userId_id: { userId, id } },
    });
    throw new ConflictException({
      code: 'conflict',
      current: current && { entry: current.data, revision: current.revision },
    });
  }

  /** Les souvenirs tirés d'un écrit disparaissent avec lui. */
  async delete(userId: string, id: string) {
    await this.prisma.personalEntry.deleteMany({
      where: { userId, OR: [{ id }, { data: { path: ['fields', 'from'], equals: id } }] },
    });
  }

  async deleteAll(userId: string) {
    await this.prisma.personalEntry.deleteMany({ where: { userId } });
  }
}
