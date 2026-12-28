import { PROVIDERS } from '@health/providers';
import type { SyncedSource } from '@health/types';
import { z } from 'zod';

const secret = z
  .string()
  .trim()
  .min(8)
  .max(4096)
  // Un secret collé avec un retour à la ligne ou une espace serait refusé sans explication.
  .regex(/^[\x21-\x7e]+$/);

const timeZone = z
  .string()
  .max(60)
  .refine((value) => {
    try {
      new Intl.DateTimeFormat('fr', { timeZone: value });
      return true;
    } catch {
      return false;
    }
  });

export const providerSchema = z.enum(Object.keys(PROVIDERS) as [SyncedSource, ...SyncedSource[]]);

export const connectSchema = z.union([
  z.strictObject({ timeZone, apiKey: secret }),
  z.strictObject({
    timeZone,
    email: z.string().trim().max(254).pipe(z.email()),
    // Repris tel quel : une espace peut faire partie du mot de passe.
    password: z.string().min(1).max(128),
  }),
  z.strictObject({
    timeZone,
    clientId: z
      .string()
      .trim()
      .min(1)
      .max(500)
      .regex(/^[\x21-\x7e]+$/),
    clientSecret: secret,
  }),
]);

export type ConnectInput = z.infer<typeof connectSchema>;
