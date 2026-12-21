import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { useRegisterSW } from 'virtual:pwa-register/react';

const HOUR = 60 * 60 * 1000;

/** Service worker lifecycle (spec 15): "a new version is ready" with an update button. */
export function UpdatePrompt() {
  const { t } = useTranslation();
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      if (registration) setInterval(() => void registration.update(), HOUR);
    },
  });

  useEffect(() => {
    if (!needRefresh) return;
    toast(t('system.updateReady'), {
      id: 'sw-update',
      duration: Number.POSITIVE_INFINITY,
      action: { label: t('system.updateNow'), onClick: () => void updateServiceWorker(true) },
      cancel: { label: t('system.later'), onClick: () => setNeedRefresh(false) },
    });
  }, [needRefresh, setNeedRefresh, t, updateServiceWorker]);

  useEffect(() => {
    if (!offlineReady) return;
    toast.success(t('system.offlineReady'), { id: 'sw-offline-ready' });
    setOfflineReady(false);
  }, [offlineReady, setOfflineReady, t]);

  return null;
}
