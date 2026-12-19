import { describe, expect, it } from 'vitest';

import { applyDocumentLanguage, createI18n, SUPPORTED_LANGUAGES } from '.';
import ar from './ar.json';
import en from './en.json';

function keyPaths(value: unknown, prefix = ''): string[] {
  if (typeof value !== 'object' || value === null) return [prefix];
  return Object.entries(value)
    .flatMap(([key, child]) => keyPaths(child, prefix ? `${prefix}.${key}` : key))
    .sort();
}

describe('i18n', () => {
  it('supports Arabic first, then English', () => {
    expect(SUPPORTED_LANGUAGES).toEqual(['ar', 'en']);
  });

  it('createI18n defaults to Arabic', () => {
    const i18n = createI18n();
    expect(i18n.language).toBe('ar');
    expect(i18n.t('app.status')).toBe(ar.app.status);
  });

  it('createI18n returns independent instances', () => {
    const arabic = createI18n('ar');
    const english = createI18n('en');
    expect(arabic.t('app.status')).toBe(ar.app.status);
    expect(english.t('app.status')).toBe(en.app.status);
  });

  it('applyDocumentLanguage sets lang and dir', () => {
    const root = document.createElement('html');
    applyDocumentLanguage('ar', root);
    expect(root.getAttribute('lang')).toBe('ar');
    expect(root.getAttribute('dir')).toBe('rtl');
    applyDocumentLanguage('en', root);
    expect(root.getAttribute('lang')).toBe('en');
    expect(root.getAttribute('dir')).toBe('ltr');
  });

  it('applyDocumentLanguage defaults to the document element', () => {
    applyDocumentLanguage('en');
    expect(document.documentElement.getAttribute('lang')).toBe('en');
    expect(document.documentElement.getAttribute('dir')).toBe('ltr');
  });

  it('Arabic and English define the same keys', () => {
    expect(keyPaths(en)).toEqual(keyPaths(ar));
  });
});
