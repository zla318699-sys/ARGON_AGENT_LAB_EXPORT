import * as z from 'zod/mini';

/** Mirrors the API's LoginIn rules (spec 14: validate in the client too). Messages are i18n keys. */
export const loginSchema = z.object({
  email: z
    .string()
    .check(
      z.trim(),
      z.toLowerCase(),
      z.minLength(3, 'auth.emailInvalid'),
      z.maxLength(254, 'auth.emailInvalid'),
      z.regex(/^[^@\s]+@[^@\s]+\.[^@\s]+$/, 'auth.emailInvalid'),
    ),
  password: z
    .string()
    .check(z.minLength(1, 'auth.passwordRequired'), z.maxLength(1024, 'auth.passwordRequired')),
});

export type LoginInput = z.infer<typeof loginSchema>;

/** Field name -> i18n key of the first problem with it. */
export function fieldErrors(
  issues: readonly { path: readonly PropertyKey[]; message: string }[],
): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of issues) {
    const field = String(issue.path[0] ?? '');
    errors[field] ??= issue.message;
  }
  return errors;
}
