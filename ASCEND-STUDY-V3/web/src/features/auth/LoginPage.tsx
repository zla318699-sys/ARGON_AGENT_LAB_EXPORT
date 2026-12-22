import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, useNavigate } from 'react-router';

import { useLogin, useSession } from '@/api/queries';
import { useErrorMessage } from '@/app/error-message';
import { Loading } from '@/app/gates';
import { Banner, Button, PasswordField, Surface, TextField } from '@/ds';

import { AuthFrame } from './AuthFrame';
import { landingPath } from './landing';
import { fieldErrors, loginSchema } from './schemas';

export function LoginPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const session = useSession();
  const login = useLogin();
  const describe = useErrorMessage();
  const [errors, setErrors] = useState<Record<string, string>>({});

  if (session.isPending) return <Loading />;
  if (session.data?.password_change_required) return <Navigate to="/change-password" replace />;
  if (session.data?.tenant) return <Navigate to="/" replace />;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const parsed = loginSchema.safeParse({
      email: form.get('email') ?? '',
      password: form.get('password') ?? '',
    });
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error.issues));
      return;
    }
    setErrors({});
    login.mutate(parsed.data, {
      onSuccess: (next) => navigate(landingPath(next), { replace: true }),
    });
  }

  return (
    <AuthFrame>
      <Surface aria-labelledby="login-title" className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <h1 id="login-title" className="text-headline">
            {t('auth.loginTitle')}
          </h1>
          <p className="text-ink-muted">{t('auth.loginLead')}</p>
        </div>
        {login.error ? (
          <Banner tone="danger" live="assertive">
            {describe(login.error)}
          </Banner>
        ) : null}
        <form noValidate onSubmit={submit} className="flex flex-col gap-5">
          <TextField
            label={t('auth.email')}
            name="email"
            type="email"
            dir="ltr"
            inputMode="email"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            required
            className="rtl:text-end"
            error={errors['email'] ? t(errors['email']) : undefined}
          />
          <PasswordField
            label={t('auth.password')}
            name="password"
            autoComplete="current-password"
            required
            showLabel={t('auth.showPassword')}
            hideLabel={t('auth.hidePassword')}
            error={errors['password'] ? t(errors['password']) : undefined}
          />
          <Button type="submit" size="lg" loading={login.isPending} className="mt-1 w-full">
            {login.isPending ? t('auth.submitting') : t('auth.submit')}
          </Button>
        </form>
      </Surface>
    </AuthFrame>
  );
}

export { LoginPage as Component };
