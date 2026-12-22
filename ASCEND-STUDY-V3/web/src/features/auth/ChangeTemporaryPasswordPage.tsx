import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, useNavigate } from 'react-router';
import { toast } from 'sonner';

import { ApiError } from '@/api/errors';
import { useLogout, useReplaceTemporaryPassword, useSession } from '@/api/queries';
import { useErrorMessage } from '@/app/error-message';
import { Loading, SignedOutRedirect } from '@/app/gates';
import { Banner, Button, PasswordField, Surface } from '@/ds';

import { AuthFrame } from './AuthFrame';
import { landingPath } from './landing';
import {
  type NewPasswordProblem,
  newPasswordProblem,
  PASSWORD_MAX,
  PASSWORD_MIN,
  PROBLEM_MESSAGES,
  rejectedNewPassword,
} from './password-rules';

/** Here the current password is the one the administrator handed out, so say that, not "current". */
const MESSAGES: Record<NewPasswordProblem, string> = {
  ...PROBLEM_MESSAGES,
  same_as_current: 'auth.sameAsTemporary',
};

/**
 * The only screen open to an account still on a password an administrator set (SEC-003): the API
 * refuses everything else until the person picks a password nobody else has seen.
 */
export function ChangeTemporaryPasswordPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const session = useSession();
  const replace = useReplaceTemporaryPassword();
  const logout = useLogout();
  const describe = useErrorMessage();
  const [errors, setErrors] = useState<{ current?: string; next?: string }>({});

  if (session.isPending) return <Loading />;
  if (!session.data) return <SignedOutRedirect />;
  if (!session.data.password_change_required) return <Navigate to={landingPath(session.data)} replace />;
  const { email } = session.data.user;

  const problemText = (problem: NewPasswordProblem) =>
    t(MESSAGES[problem], { min: PASSWORD_MIN, max: PASSWORD_MAX });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const current = String(form.get('current_password') ?? '');
    const next = String(form.get('new_password') ?? '');
    const found: { current?: string; next?: string } = {};
    if (!current) found.current = t('auth.passwordRequired');
    const problem = newPasswordProblem({ current, next, email });
    if (problem) found.next = problemText(problem);
    setErrors(found);
    if (found.current || found.next) return;
    replace.mutate(
      { current_password: current, new_password: next },
      {
        onSuccess: (fresh) => {
          toast.success(t('auth.passwordSaved'));
          navigate(landingPath(fresh), { replace: true });
        },
        onError: (error) => {
          const rejected = rejectedNewPassword(error);
          if (rejected) setErrors({ next: problemText(rejected) });
          else if (error instanceof ApiError && error.code === 'invalid_credentials')
            setErrors({ current: t('auth.temporaryPasswordWrong') });
        },
      },
    );
  }

  function signOut() {
    logout.mutate(undefined, {
      onSettled: () => {
        toast(t('auth.signedOut'));
        navigate('/login', { replace: true });
      },
    });
  }

  const handled =
    rejectedNewPassword(replace.error) !== null ||
    (replace.error instanceof ApiError && replace.error.code === 'invalid_credentials');

  return (
    <AuthFrame>
      <Surface aria-labelledby="choose-password-title" className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <h1 id="choose-password-title" className="text-headline">
            {t('auth.chooseOwnTitle')}
          </h1>
          <p className="text-ink-muted">{t('auth.chooseOwnLead')}</p>
        </div>
        {replace.error && !handled ? (
          <Banner tone="danger" live="assertive">
            {describe(replace.error)}
          </Banner>
        ) : null}
        <form noValidate onSubmit={submit} className="flex flex-col gap-5">
          {/* Lets password managers file the new password under the right account. */}
          <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />
          <PasswordField
            label={t('auth.temporaryPassword')}
            name="current_password"
            autoComplete="current-password"
            required
            showLabel={t('auth.showPassword')}
            hideLabel={t('auth.hidePassword')}
            error={errors.current}
          />
          <PasswordField
            label={t('settings.newPassword')}
            hint={t('auth.newPasswordHint', { min: PASSWORD_MIN })}
            name="new_password"
            autoComplete="new-password"
            required
            showLabel={t('auth.showPassword')}
            hideLabel={t('auth.hidePassword')}
            error={errors.next}
          />
          <Button type="submit" size="lg" loading={replace.isPending} className="mt-1 w-full">
            {t('auth.saveNewPassword')}
          </Button>
        </form>
        <Button variant="ghost" onClick={signOut} loading={logout.isPending} className="self-center">
          {t('nav.logout')}
        </Button>
      </Surface>
    </AuthFrame>
  );
}

export { ChangeTemporaryPasswordPage as Component };
