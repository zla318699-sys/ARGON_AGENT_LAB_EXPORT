import { WifiOff } from 'lucide-react';
import { lazy, type ReactNode, Suspense } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate } from 'react-router';

import { NetworkError } from '@/api/errors';
import { useSession, useSettings } from '@/api/queries';
import { useSessionEnd } from '@/api/session-end';
import { Button, Spinner } from '@/ds';

import { useApplySettings } from './apply-settings';

export function FullScreenStatus({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh items-center justify-center px-6">
      <div className="flex max-w-md flex-col items-center gap-4 text-center">{children}</div>
    </div>
  );
}

export function Loading() {
  const { t } = useTranslation();
  return (
    <FullScreenStatus>
      <Spinner className="size-7 text-accent" />
      <p className="text-ink-muted">{t('app.loading')}</p>
    </FullScreenStatus>
  );
}

/** Shown when the shell opened from cache but the server cannot be reached (spec 15). */
export function OfflineGate({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <FullScreenStatus>
      <WifiOff className="size-9 text-warning" aria-hidden />
      <h1 className="text-headline">{t('system.offlineTitle')}</h1>
      <p className="text-ink-muted">{t('system.offlineLead')}</p>
      <Button variant="secondary" onClick={onRetry}>
        {t('system.retry')}
      </Button>
    </FullScreenStatus>
  );
}

/** Where a screen that needs a session sends someone without one. */
export function SignedOutRedirect() {
  const ended = useSessionEnd((state) => state.ended);
  return <Navigate to={ended ? '/session-expired' : '/login'} replace />;
}

// The signed-in shell (navigation, account menu) loads only once there is a session to show.
const AppShell = lazy(() => import('./AppShell').then((module) => ({ default: module.AppShell })));

/** Every app screen needs a session with a chosen tenant; anything else is routed away. */
export function RequireTenant() {
  const session = useSession();
  const settings = useSettings(session.data?.tenant?.id);
  useApplySettings(settings.data);

  if (session.isPending) return <Loading />;
  if (session.error instanceof NetworkError) return <OfflineGate onRetry={() => void session.refetch()} />;
  if (session.error) throw session.error;
  if (!session.data) return <SignedOutRedirect />;
  // The API refuses every app request until a password an administrator set is replaced (SEC-003).
  if (session.data.password_change_required) return <Navigate to="/change-password" replace />;
  const { tenant } = session.data;
  if (!tenant) return <Navigate to="/select-tenant" replace />;
  return (
    <Suspense fallback={<Loading />}>
      <AppShell session={{ ...session.data, tenant }} />
    </Suspense>
  );
}
