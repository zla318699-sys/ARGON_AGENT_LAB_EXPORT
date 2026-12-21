import { Clock3 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { useMeta } from '@/api/queries';
import { buttonClass, Surface } from '@/ds';

import { AuthFrame } from './AuthFrame';

export function SessionExpiredPage() {
  const { t } = useTranslation();
  const meta = useMeta();

  return (
    <AuthFrame>
      <Surface aria-labelledby="expired-title" className="flex flex-col gap-5">
        <Clock3 className="size-8 text-secondary" aria-hidden />
        <h1 id="expired-title" className="text-headline">
          {t('auth.expiredTitle')}
        </h1>
        {meta.data ? (
          <p className="text-ink-muted">
            {t('auth.expiredLead', {
              idle: t('units.afterDays', { count: meta.data.session_idle_days }),
              absolute: t('units.afterDays', { count: meta.data.session_absolute_days }),
            })}
          </p>
        ) : null}
        <Link to="/login" replace className={buttonClass({ size: 'lg' })}>
          {t('auth.signInAgain')}
        </Link>
      </Surface>
    </AuthFrame>
  );
}

export { SessionExpiredPage as Component };
