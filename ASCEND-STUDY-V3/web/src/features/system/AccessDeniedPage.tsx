import { ShieldX } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { buttonClass } from '@/ds';

/** Where a screen sends a student whose role does not allow it (the API refuses the data anyway). */
export function AccessDeniedPage() {
  const { t } = useTranslation();
  return (
    <section aria-labelledby="denied-title" className="flex max-w-xl flex-col items-start gap-4 py-10">
      <ShieldX className="size-9 text-warning" aria-hidden />
      <h1 id="denied-title" className="text-headline">
        {t('system.deniedTitle')}
      </h1>
      <p className="text-ink-muted">{t('system.deniedLead')}</p>
      <Link to="/" className={buttonClass({ variant: 'secondary' })}>
        {t('system.goHome')}
      </Link>
    </section>
  );
}

export { AccessDeniedPage as Component };
