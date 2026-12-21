import { beforeEach, describe, expect, it } from 'vitest';

import { applyToDocument, readStoredPreferences, STORAGE_KEYS, useUiStore } from './ui-store';

describe('ui store (theme and language only, spec 14)', () => {
  beforeEach(() => {
    localStorage.clear();
    useUiStore.setState(readStoredPreferences());
  });

  it('defaults to Arabic and the dark theme', () => {
    expect(readStoredPreferences()).toEqual({ theme: 'dark', language: 'ar' });
  });

  it('persists only the two allowed keys', () => {
    useUiStore.getState().setTheme('light');
    useUiStore.getState().setLanguage('en');
    expect(Object.keys(localStorage).sort()).toEqual([STORAGE_KEYS.language, STORAGE_KEYS.theme].sort());
    expect(localStorage.getItem(STORAGE_KEYS.theme)).toBe('light');
    expect(localStorage.getItem(STORAGE_KEYS.language)).toBe('en');
  });

  it('ignores values it did not write', () => {
    localStorage.setItem(STORAGE_KEYS.theme, '<script>');
    localStorage.setItem(STORAGE_KEYS.language, 'fr');
    expect(readStoredPreferences()).toEqual({ theme: 'dark', language: 'ar' });
  });

  it('sets direction, language and theme on the html element', () => {
    applyToDocument({ theme: 'light', language: 'en' });
    expect(document.documentElement.dir).toBe('ltr');
    expect(document.documentElement.lang).toBe('en');
    expect(document.documentElement.dataset['theme']).toBe('light');
    applyToDocument({ theme: 'dark', language: 'ar' });
    expect(document.documentElement.dir).toBe('rtl');
    expect(document.documentElement.lang).toBe('ar');
    expect(document.documentElement.dataset['theme']).toBe('dark');
  });
});
