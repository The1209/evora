import { BadRequestException, type PipeTransform } from '@nestjs/common';
import { z } from 'zod';

const email = z.string().trim().toLowerCase().max(254).pipe(z.email());

/** Longueur plutôt que complexité, comme le recommande le NIST. */
const newPassword = z
  .string()
  .min(12)
  .max(128)
  .refine((value) => new Set(value).size >= 5);

const existingPassword = z.string().min(1).max(128);

export const registerSchema = z.object({
  email,
  firstName: z.string().trim().min(1).max(40),
  password: newPassword,
});
export const loginSchema = z.object({ email, password: existingPassword });
export const changePasswordSchema = z.object({ currentPassword: existingPassword, newPassword });
export const deleteAccountSchema = z.object({ password: existingPassword });

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type DeleteAccountInput = z.infer<typeof deleteAccountSchema>;

/** Refuse une saisie invalide en nommant les champs, sans jamais répéter leur contenu. */
export class Validate<T> implements PipeTransform<unknown, T> {
  constructor(private readonly schema: z.ZodType<T>) {}

  transform(value: unknown): T {
    const result = this.schema.safeParse(value);
    if (result.success) return result.data;
    const fields = [...new Set(result.error.issues.map((issue) => String(issue.path[0] ?? '')))];
    throw new BadRequestException({ code: 'invalid_input', fields });
  }
}
