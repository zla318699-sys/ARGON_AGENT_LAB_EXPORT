import type { User } from './api/client';
import { AuthProvider, useAuth } from './auth/AuthProvider';
import { Button, Spinner } from './ds';
import { useHashRoute } from './hooks/useHashRoute';
import { useTheme } from './hooks/useTheme';
import { I18nProvider, useI18n } from './i18n/I18nProvider';
import { HomeScreen } from './screens/HomeScreen';
import { MembersScreen } from './screens/MembersScreen';
import { SignInScreen } from './screens/SignInScreen';

export function App() {
  return (
    <I18nProvider>
      <AuthProvider>
        <Root />
      </AuthProvider>
    </I18nProvider>
  );
}

function Root() {
  const { state } = useAuth();
  const { t } = useI18n();
  if (state.status === 'loading') {
    return (
      <div role="status" className="grid min-h-dvh place-items-center text-ink-muted">
        <span className="flex items-center gap-2">
          <Spinner /> {t('loading')}
        </span>
      </div>
    );
  }
  return state.status === 'signedIn' ? <Shell user={state.user} /> : <SignInScreen />;
}

export function Shell({ user }: { user: User }) {
  const { t, locale, setLocale } = useI18n();
  const { signOut } = useAuth();
  const { theme, toggle } = useTheme();
  const [route, go] = useHashRoute();
  const isOwner = user.role === 'owner';
  const current = route === 'members' && isOwner ? 'members' : 'home';

  const tabs = [
    { id: 'home' as const, label: t('nav.home') },
    ...(isOwner ? [{ id: 'members' as const, label: t('nav.members') }] : []),
  ];

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-6xl flex-col gap-5 px-4 pb-10 pt-[max(1rem,env(safe-area-inset-top))]">
      <header className="glass flex flex-wrap items-center justify-between gap-3 px-4 py-2">
        <div className="flex items-center gap-3">
          <img src="/icons/icon.svg" alt="" className="size-8" />
          <span className="font-bold" dir="ltr">
            {t('app.name')}
          </span>
        </div>
        <nav aria-label={t('app.name')} className="flex gap-1">
          {tabs.map((tab) => (
            <a
              key={tab.id}
              href={`#/${tab.id}`}
              onClick={(e) => {
                e.preventDefault();
                go(tab.id);
              }}
              aria-current={current === tab.id ? 'page' : undefined}
              className="inline-flex min-h-11 items-center rounded-[var(--radius-control)] px-3 text-sm font-semibold text-ink-muted aria-[current=page]:bg-accent-soft aria-[current=page]:text-ink"
            >
              {tab.label}
            </a>
          ))}
        </nav>
        <div className="flex flex-wrap gap-1">
          <Button variant="quiet" onClick={toggle}>
            {theme === 'dark' ? t('pref.theme.toLight') : t('pref.theme.toDark')}
          </Button>
          <Button
            variant="quiet"
            onClick={() => setLocale(locale === 'ar' ? 'en' : 'ar')}
            lang={locale === 'ar' ? 'en' : 'ar'}
          >
            {t('pref.language')}
          </Button>
          <Button variant="quiet" onClick={signOut}>
            {t('nav.signOut')}
          </Button>
        </div>
      </header>
      <main>{current === 'members' ? <MembersScreen /> : <HomeScreen user={user} />}</main>
    </div>
  );
}
