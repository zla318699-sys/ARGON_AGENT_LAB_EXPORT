import { describe, expect, it } from 'vitest';

import { ApiError } from '@/api/errors';

import { newPasswordProblem, PASSWORD_MIN, rejectedNewPassword } from './password-rules';

const email = 'student@demo.ascend.invalid';

describe('the rules for a new password', () => {
  it('accepts a long password that is neither the current one nor the email', () => {
    expect(
      newPasswordProblem({ current: 'old-pass-1234', next: 'a-brand-new-passphrase', email }),
    ).toBeNull();
  });

  it('counts characters, not UTF-16 units, as the API does', () => {
    const emoji = '🙂'.repeat(PASSWORD_MIN - 1);
    expect(newPasswordProblem({ current: 'x', next: emoji, email })).toBe('too_short');
    expect(newPasswordProblem({ current: 'x', next: `${emoji}🙂`, email })).toBeNull();
  });

  it('refuses one longer than the API accepts', () => {
    expect(newPasswordProblem({ current: 'x', next: 'a'.repeat(1025), email })).toBe('too_long');
  });

  it('refuses the email, whatever its case or spaces', () => {
    expect(newPasswordProblem({ current: 'x', next: `  ${email.toUpperCase()} `, email })).toBe('too_weak');
  });

  it('refuses keeping the current password', () => {
    expect(newPasswordProblem({ current: 'same-password-123', next: 'same-password-123', email })).toBe(
      'same_as_current',
    );
  });
});

describe('reading the API refusal of a new password', () => {
  function refusal(issue: string) {
    return new ApiError(
      422,
      'validation_error',
      '',
      { fields: [{ field: 'body.new_password', issue }] },
      null,
    );
  }

  it('names the rule the API applied', () => {
    expect(rejectedNewPassword(refusal('same_as_current'))).toBe('same_as_current');
    expect(rejectedNewPassword(refusal('too_weak'))).toBe('too_weak');
  });

  it('ignores refusals about anything else', () => {
    const other = new ApiError(
      422,
      'validation_error',
      '',
      { fields: [{ field: 'body.other', issue: 'x' }] },
      null,
    );
    expect(rejectedNewPassword(other)).toBeNull();
    expect(rejectedNewPassword(new ApiError(400, 'invalid_credentials', '', {}, null))).toBeNull();
    expect(rejectedNewPassword(new Error('boom'))).toBeNull();
  });

  it('treats a length refusal from the schema as too short', () => {
    const schema = new ApiError(
      422,
      'validation_error',
      '',
      { fields: [{ field: 'body.new_password', issue: 'string_too_short' }] },
      null,
    );
    expect(rejectedNewPassword(schema)).toBe('too_short');
  });
});
