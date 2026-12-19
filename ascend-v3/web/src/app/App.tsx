import type { i18n as I18n } from 'i18next';
import { useEffect } from 'react';
import { I18nextProvider, useTranslation } from 'react-i18next';

import { applyDocumentLanguage, isLanguage, type Language } from '../i18n';

function Shell() {
  const { t, i18n } = useTranslation();
  const language: Language = isLanguage(i18n.resolvedLanguage) ? i18n.resolvedLanguage : 'ar';
  const other: Language = language === 'ar' ? 'en' : 'ar';

  useEffect(() => {
    applyDocumentLanguage(language);
    document.title = t('app.documentTitle');
  }, [language, t]);

  return (
    <main>
      <h1>{t('app.name')}</h1>
      <p>{t('app.status')}</p>
      <button type="button" onClick={() => void i18n.changeLanguage(other)}>
        {t('app.switchLanguage')}
      </button>
    </main>
  );
}

export function App({ i18n }: { i18n: I18n }) {
  return (
    <I18nextProvider i18n={i18n}>
      <Shell />
    </I18nextProvider>
  );
}
