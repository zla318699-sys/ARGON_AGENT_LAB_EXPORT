/**
 * Local UI preferences. Spec 14: web storage holds the theme and the language, nothing else.
 * The same two keys are read by public/theme-init.js before first paint.
 */
import { create } from 'zustand';

import type { Numerals } from '@/lib/format';

export type Theme = 'dark' | 'light';
export type Language = 'ar' | 'en';

export interface Preferences {
  theme: Theme;
  language: Language;
}

export const STORAGE_KEYS = { theme: 'ascend.theme', language: 'ascend.lang' } as const;

const THEMES: readonly Theme[] = ['dark', 'light'];
const LANGUAGES: readonly Language[] = ['ar', 'en'];

function read<T extends string>(key: string, allowed: readonly T[], fallback: T): T {
  try {
    const value = localStorage.getItem(key);
    return allowed.includes(value as T) ? (value as T) : fallback;
  } catch {
    return fallback; // storage can be disabled (private mode, policy)
  }
}

function write(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // The choice still applies for this visit.
  }
}

export function readStoredPreferences(): Preferences {
  return {
    theme: read(STORAGE_KEYS.theme, THEMES, 'dark'),
    language: read(STORAGE_KEYS.language, LANGUAGES, 'ar'),
  };
}

export function applyToDocument({ theme, language }: Preferences): void {
  const html = document.documentElement;
  html.dataset['theme'] = theme;
  html.lang = language;
  html.dir = language === 'ar' ? 'rtl' : 'ltr';
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', theme === 'dark' ? '#0B1026' : '#F5F7FF');
}

interface UiState extends Preferences {
  /** From the student's server-side settings; kept in memory only, never in web storage. */
  numerals: Numerals;
  setTheme: (theme: Theme) => void;
  setLanguage: (language: Language) => void;
  setNumerals: (numerals: Numerals) => void;
}

export const useUiStore = create<UiState>()((set, get) => ({
  ...readStoredPreferences(),
  numerals: 'latn',
  setNumerals: (numerals) => set({ numerals }),
  setTheme: (theme) => {
    write(STORAGE_KEYS.theme, theme);
    set({ theme });
    applyToDocument({ theme, language: get().language });
  },
  setLanguage: (language) => {
    write(STORAGE_KEYS.language, language);
    set({ language });
    applyToDocument({ theme: get().theme, language });
  },
}));
