import { Download } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Banner, Button } from '@/ds';

import { promptInstall, useInstallState } from './install';

/**
 * Install help. On the home screen it appears only when installing is possible; in settings it
 * always says where things stand.
 */
export function InstallCard({ placement }: { placement: 'home' | 'settings' }) {
  const { t } = useTranslation();
  const state = useInstallState();
  const [busy, setBusy] = useState(false);

  if (placement === 'home' && (state === 'installed' || state === 'unavailable')) return null;
  if (state === 'installed') return <Banner tone="success">{t('system.installed')}</Banner>;
  if (state === 'unavailable') return <p className="text-ink-muted">{t('system.installUnavailable')}</p>;

  return (
    <div className="flex flex-col items-start gap-3">
      {placement === 'home' ? <h3 className="text-lead font-semibold">{t('system.installTitle')}</h3> : null}
      <p className="text-ink-muted">{t('system.installLead')}</p>
      {state === 'available' ? (
        <Button
          loading={busy}
          icon={<Download className="size-5" aria-hidden />}
          onClick={() => {
            setBusy(true);
            void promptInstall().finally(() => setBusy(false));
          }}
        >
          {t('system.installAction')}
        </Button>
      ) : (
        <p>{t('system.installIos')}</p>
      )}
    </div>
  );
}
