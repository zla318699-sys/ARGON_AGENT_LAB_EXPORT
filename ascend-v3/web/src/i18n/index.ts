import i18next, { type i18n } from 'i18next';
import { initReactI18next } from 'react-i18next';

import ar from './ar.json';
import en from './en.json';

/** Arabic first: it is the default and the fallback (build prompt, section 10). */
export const SUPPORTED_LANGUAGES = ['ar', 'en'] as const;
export type Language = (typeof SUPPORTED_LANGUAGES)[number];

const DIRECTION: Record<Language, 'rtl' | 'ltr'> = { ar: 'rtl', en: 'ltr' };

export function isLanguage(value: string | undefined): value is Language {
  return SUPPORTED_LANGUAGES.some((language) => language === value);
}

/** A fresh i18next instance with both languages loaded synchronously. */
export function createI18n(lng: Language = 'ar'): i18n {
  const instance = i18next.createInstance();
  void instance.use(initReactI18next).init({
    resources: { ar: { translation: ar }, en: { translation: en } },
    lng,
    fallbackLng: 'ar',
    supportedLngs: [...SUPPORTED_LANGUAGES],
    initAsync: false,
    interpolation: { escapeValue: false },
  });
  return instance;
}

export function applyDocumentLanguage(lng: Language, root: HTMLElement = document.documentElement): void {
  root.setAttribute('lang', lng);
  root.setAttribute('dir', DIRECTION[lng]);
}
