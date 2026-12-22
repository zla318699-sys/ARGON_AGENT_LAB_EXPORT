/**
 * The rules a new password must meet, checked in the browser before anything is sent and mirrored
 * from the API (NewPassword in identity/schemas.py and the checks in change_password), so a person
 * hears about a problem next to the field instead of after a round trip.
 */
import { ApiError } from '@/api/errors';

export const PASSWORD_MIN = 12;
export const PASSWORD_MAX = 1024;

export type NewPasswordProblem = 'too_short' | 'too_long' | 'too_weak' | 'same_as_current';

/** i18n key for each problem; `too_short` and `too_long` take {min} or {max}. */
export const PROBLEM_MESSAGES: Record<NewPasswordProblem, string> = {
  too_short: 'settings.passwordTooShort',
  too_long: 'settings.passwordTooLong',
  too_weak: 'settings.passwordTooWeak',
  same_as_current: 'settings.passwordSameAsCurrent',
};

export function newPasswordProblem({
  current,
  next,
  email,
}: {
  current: string;
  next: string;
  email: string;
}): NewPasswordProblem | null {
  // The API counts code points (Python str length); spreading a string does the same here.
  const length = [...next].length;
  if (length < PASSWORD_MIN) return 'too_short';
  if (length > PASSWORD_MAX) return 'too_long';
  if (next.trim().toLowerCase() === email.trim().toLowerCase()) return 'too_weak';
  if (next === current) return 'same_as_current';
  return null;
}

const SCHEMA_ISSUES: Record<string, NewPasswordProblem> = {
  string_too_short: 'too_short',
  string_too_long: 'too_long',
  too_weak: 'too_weak',
  same_as_current: 'same_as_current',
};

/** Which rule the API refused the new password under, or null when the error is about something else. */
export function rejectedNewPassword(error: unknown): NewPasswordProblem | null {
  if (!(error instanceof ApiError) || error.code !== 'validation_error') return null;
  const fields = Array.isArray(error.details['fields']) ? (error.details['fields'] as unknown[]) : [];
  for (const entry of fields) {
    if (!entry || typeof entry !== 'object') continue;
    const { field, issue } = entry as { field?: unknown; issue?: unknown };
    if (field === 'body.new_password' && typeof issue === 'string' && issue in SCHEMA_ISSUES) {
      return SCHEMA_ISSUES[issue] ?? null;
    }
  }
  return null;
}
