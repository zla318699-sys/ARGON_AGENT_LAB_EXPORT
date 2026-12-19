import { createContext, useCallback, useContext, useLayoutEffect, useMemo, useState, type ReactNode } from 'react';
import { intlLocale, messages, type Locale, type MessageKey } from './strings';

type Vars = Record<string, string | number>;

interface I18n {
  locale: Locale;
  dir: 'rtl' | 'ltr';
  setLocale: (locale: Locale) => void;
  t: (key: MessageKey, vars?: Vars) => string;
  formatNumber: (n: number) => string;
  formatDate: (iso: string) => string;
}

const I18nContext = createContext<I18n | null>(null);
const STORAGE_KEY = 'ascend.locale';

function initialLocale(): Locale {
  const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
  return saved === 'en' || saved === 'ar' ? saved : 'ar';
}

export function I18nProvider({ children, locale: forced }: { children: ReactNode; locale?: Locale }) {
  const [locale, setLocaleState] = useState<Locale>(forced ?? initialLocale);
  const dir = locale === 'ar' ? 'rtl' : 'ltr';

  // Direction lives on <html>, never in CSS.
  useLayoutEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = dir;
  }, [locale, dir]);

  const setLocale = useCallback((next: Locale) => {
    localStorage.setItem(STORAGE_KEY, next);
    setLocaleState(next);
  }, []);

  const value = useMemo<I18n>(() => {
    const numberFmt = new Intl.NumberFormat(intlLocale[locale]);
    const dateFmt = new Intl.DateTimeFormat(intlLocale[locale], { weekday: 'long', day: 'numeric', month: 'long' });
    return {
      locale,
      dir,
      setLocale,
      t: (key, vars) =>
        messages[locale][key].replace(/\{(\w+)\}/g, (_, name: string) => {
          const v = vars?.[name];
          return typeof v === 'number' ? numberFmt.format(v) : String(v ?? '');
        }),
      formatNumber: (n) => numberFmt.format(n),
      formatDate: (iso) => dateFmt.format(new Date(`${iso}T12:00:00`)),
    };
  }, [locale, dir, setLocale]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18n {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider');
  return ctx;
}
