/**
 * i18next setup. Every interface string lives in ar.json / en.json (spec 11): Arabic first,
 * English as the LTR alternative. Numbers go through the `num` formatter so they follow the
 * student's digit setting.
 */
import i18next, { type i18n as I18n } from 'i18next';
import { initReactI18next } from 'react-i18next';

import type { Language } from '@/app/ui-store';
import { formatNumber, type Numerals } from '@/lib/format';

import ar from './ar.json';
import en from './en.json';

export const resources = { ar: { translation: ar }, en: { translation: en } } as const;

export async function createI18n(language: Language, numerals: () => Numerals, react = false): Promise<I18n> {
  const instance = i18next.createInstance();
  if (react) instance.use(initReactI18next);
  await instance.init({
    resources,
    lng: language,
    fallbackLng: 'ar',
    supportedLngs: ['ar', 'en'],
    interpolation: { escapeValue: false }, // React escapes output
    returnNull: false,
  });
  instance.services.formatter?.add('num', (value: unknown, lng: string | undefined) =>
    typeof value === 'number' ? formatNumber(value, lng === 'en' ? 'en' : 'ar', numerals()) : String(value),
  );
  return instance;
}
