import { useTranslation } from 'react-i18next';

import { ApiError, NetworkError } from '@/api/errors';

/** One sentence that says what went wrong and what to do (server text is already localised). */
export function useErrorMessage(): (error: unknown) => string {
  const { t } = useTranslation();
  return (error) => {
    if (error instanceof NetworkError) return t('errors.network');
    if (error instanceof ApiError) {
      if (error.code === 'rate_limited' && error.retryAfter)
        return t('errors.rate_limited', { seconds: error.retryAfter });
      if (error.message) return error.message;
      return t(`errors.${error.code}`, { defaultValue: t('errors.http_error') });
    }
    return t('errors.http_error');
  };
}
