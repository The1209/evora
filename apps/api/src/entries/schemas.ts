import { KINDS, LIMITS, THEMES, type EntryKind, type Theme } from '@health/evolution';
import { z } from 'zod';

const keysOf = <T extends string>(record: Record<T, unknown>) =>
  z.enum(Object.keys(record) as [T, ...T[]]);

export const entryIdSchema = z.uuid();

export const entrySchema = z.strictObject({
  id: entryIdSchema,
  kind: keysOf<EntryKind>(KINDS),
  theme: keysOf<Theme>(THEMES),
  title: z.string().max(LIMITS.title),
  text: z.string().max(LIMITS.text),
  date: z.iso.date(),
  fields: z
    .record(z.string().regex(/^[a-zA-Z]{1,40}$/), z.string().max(LIMITS.field))
    .refine((fields) => Object.keys(fields).length <= 20),
  notes: z
    .array(
      z.strictObject({
        id: entryIdSchema,
        at: z.iso.datetime(),
        author: z.enum(['me', 'assistant']),
        text: z.string().min(1).max(LIMITS.text),
      }),
    )
    .max(LIMITS.notes),
  isOpen: z.boolean(),
  isShared: z.boolean(),
  reviewOn: z.iso.date().nullable(),
});

export const saveEntrySchema = z.object({
  /** 0 pour un nouvel écrit, sinon la version de départ. */
  revision: z.number().int().min(0),
  entry: entrySchema,
});

export type SaveEntryInput = z.infer<typeof saveEntrySchema>;
