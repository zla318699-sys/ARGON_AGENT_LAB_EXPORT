import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { FullScreenStatus } from '@/app/gates';
import { buttonClass } from '@/ds';
import { BrandMark } from '@/ds/art/BrandMark';

export function NotFoundPage() {
  const { t } = useTranslation();
  return (
    <main id="main" tabIndex={-1} className="outline-none">
      <FullScreenStatus>
        <BrandMark className="size-12" />
        <h1 className="text-headline">{t('system.notFoundTitle')}</h1>
        <p className="text-ink-muted">{t('system.notFoundLead')}</p>
        <Link to="/" className={buttonClass()}>
          {t('system.goHome')}
        </Link>
      </FullScreenStatus>
    </main>
  );
}

export { NotFoundPage as Component };
