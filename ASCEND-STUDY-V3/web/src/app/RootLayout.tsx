import { useQueryClient } from '@tanstack/react-query';
import { WifiOff } from 'lucide-react';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Outlet, useLocation } from 'react-router';
import { Toaster } from 'sonner';

import { onUnauthorized } from '@/api/instance';
import { resetFor } from '@/api/queries';
import { useSessionEnd } from '@/api/session-end';
import { UpdatePrompt } from '@/pwa/UpdatePrompt';

import { useOnline } from './network';
import { useUiStore } from './ui-store';

/** Wraps every screen: background light, skip link, offline banner, toasts and update prompt. */
export function RootLayout() {
  const { t } = useTranslation();
  const online = useOnline();
  const location = useLocation();
  const client = useQueryClient();
  const markEnded = useSessionEnd((state) => state.markEnded);
  const theme = useUiStore((s) => s.theme);
  const language = useUiStore((s) => s.language);

  // A 401 mid-use means the session is gone: drop everything cached for it. Screens that need a
  // session then route away themselves (SignedOutRedirect), so there is exactly one navigation.
  useEffect(
    () =>
      onUnauthorized((code) => {
        if (code !== 'session_expired' && code !== 'not_authenticated') return;
        if (code === 'session_expired') markEnded();
        resetFor(client, null);
      }),
    [client, markEnded],
  );

  useEffect(() => {
    document.getElementById('main')?.focus({ preventScroll: true });
  }, [location.pathname]);

  return (
    <>
      <div className="aurora-backdrop" aria-hidden="true" />
      <a
        href="#main"
        className="fixed start-3 top-3 z-50 -translate-y-24 rounded-control bg-accent px-4 py-2 font-medium text-accent-ink transition-component focus-visible:translate-y-0"
      >
        {t('app.skipToContent')}
      </a>
      {online ? null : (
        <div role="status" className="sticky top-0 z-40 border-b border-warning/40 bg-warning-soft glass-bar">
          <p className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-2 text-meta text-ink sm:px-6">
            <WifiOff className="size-4 shrink-0 text-warning" aria-hidden />
            {t('system.offline')}
          </p>
        </div>
      )}
      <Outlet />
      <UpdatePrompt />
      <Toaster
        dir={language === 'ar' ? 'rtl' : 'ltr'}
        theme={theme}
        position="top-center"
        closeButton={false}
        toastOptions={{
          classNames: {
            toast: 'rounded-control! border-glass-border! bg-surface! shadow-raised! text-ink! font-sans!',
            description: 'text-ink-muted!',
            actionButton: 'bg-accent! text-accent-ink! rounded-[10px]! min-h-9! px-3!',
            cancelButton: 'bg-glass! text-ink! rounded-[10px]! min-h-9! px-3!',
          },
        }}
      />
    </>
  );
}
