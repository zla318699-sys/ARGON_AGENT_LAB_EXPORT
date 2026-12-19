import { useState, type FormEvent } from 'react';
import { ApiError } from '../api/client';
import { useAuth } from '../auth/AuthProvider';
import { Button, GlassCard, Notice, TextField } from '../ds';
import { useI18n } from '../i18n/I18nProvider';
import type { MessageKey } from '../i18n/strings';

const DEMO = [
  { key: 'signIn.demoStudent', email: 'student@ascend.demo' },
  { key: 'signIn.demoOwner', email: 'owner@ascend.demo' },
] as const;

const KNOWN_ERRORS = new Set(['invalid_credentials', 'too_many_attempts', 'network']);

export function SignInScreen() {
  const { t } = useI18n();
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    try {
      await signIn(email, password);
    } catch (err) {
      const code = err instanceof ApiError ? err.code : 'generic';
      setError(KNOWN_ERRORS.has(code) ? (`error.${code}` as MessageKey) : 'error.generic');
      setPending(false);
    }
  }

  return (
    <main className="screen-enter mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-6 px-5 py-10">
      <header className="flex flex-col gap-2">
        <p className="text-sm font-semibold text-secondary" dir="ltr">
          {t('app.name')}
        </p>
        <h1 className="text-4xl font-bold leading-tight">{t('signIn.title')}</h1>
        <p className="text-ink-muted">{t('signIn.subtitle')}</p>
      </header>

      <GlassCard aria-labelledby="sign-in-form-title">
        <h2 id="sign-in-form-title" className="sr-only">
          {t('signIn.title')}
        </h2>
        <form className="flex flex-col gap-4" onSubmit={onSubmit} noValidate>
          <TextField
            label={t('signIn.email')}
            type="email"
            name="email"
            dir="ltr"
            autoComplete="username"
            inputMode="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <TextField
            label={t('signIn.password')}
            type="password"
            name="password"
            dir="ltr"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          {error && <Notice tone="danger">{t(error)}</Notice>}
          <Button type="submit" pending={pending} disabled={!email.trim() || !password}>
            {pending ? t('signIn.pending') : t('signIn.submit')}
          </Button>
        </form>
      </GlassCard>

      <section aria-labelledby="demo-title" className="flex flex-col gap-3">
        <h2 id="demo-title" className="text-sm font-semibold text-ink-muted">
          {t('signIn.demo')}
        </h2>
        <p className="text-sm text-ink-muted">{t('signIn.demoHint')}</p>
        <div className="flex flex-wrap gap-2">
          {DEMO.map((d) => (
            <Button key={d.email} type="button" variant="quiet" onClick={() => setEmail(d.email)}>
              {t(d.key)}{' '}
              <bdi dir="ltr" className="font-normal text-ink-muted">
                {d.email}
              </bdi>
            </Button>
          ))}
        </div>
      </section>
    </main>
  );
}
