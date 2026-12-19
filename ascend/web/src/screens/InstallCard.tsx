import { Button, GlassCard } from '../ds';
import { useInstallPrompt } from '../hooks/useInstallPrompt';
import { useI18n } from '../i18n/I18nProvider';

export function InstallCard() {
  const { t } = useI18n();
  const { state, install } = useInstallPrompt();

  return (
    <GlassCard aria-labelledby="install-title" className="flex h-full flex-col gap-2">
      <h2 id="install-title" className="text-lg font-semibold">
        {state === 'installed' ? t('install.done') : t('install.title')}
      </h2>
      {state !== 'installed' && (
        <p className="text-sm text-ink-muted">{state === 'ios' ? t('install.ios') : t('install.body')}</p>
      )}
      {state === 'available' && (
        <Button onClick={install} className="mt-auto self-start">
          {t('install.action')}
        </Button>
      )}
    </GlassCard>
  );
}
