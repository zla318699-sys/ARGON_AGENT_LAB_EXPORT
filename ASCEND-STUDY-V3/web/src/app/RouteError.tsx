import { RotateCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { isRouteErrorResponse, useRouteError } from 'react-router';

import { Button } from '@/ds';

import { FullScreenStatus } from './gates';

/** Last-resort error screen: plain words, one action, no stack traces (spec 13.4). */
export function RouteError() {
  const { t } = useTranslation();
  const error = useRouteError();
  const notFound = isRouteErrorResponse(error) && error.status === 404;
  return (
    <FullScreenStatus>
      <h1 className="text-headline">{notFound ? t('system.notFoundTitle') : t('system.errorTitle')}</h1>
      <p className="text-ink-muted">{notFound ? t('system.notFoundLead') : t('system.errorLead')}</p>
      <Button
        variant="secondary"
        icon={<RotateCw className="size-4" aria-hidden />}
        onClick={() => window.location.reload()}
      >
        {t('system.reload')}
      </Button>
    </FullScreenStatus>
  );
}
