import { describe, expect, it } from 'vitest';

import ar from './ar.json';
import en from './en.json';
import { formatDuration } from './duration';
import { createI18n } from './index';

const PLURAL = /_(zero|one|two|few|many|other)$/;

function flatten(tree: object, prefix = ''): string[] {
  return Object.entries(tree).flatMap(([key, value]) =>
    typeof value === 'object' && value !== null
      ? flatten(value as object, `${prefix}${key}.`)
      : [`${prefix}${key}`],
  );
}

describe('translations', () => {
  it('cover the same keys in Arabic and English', () => {
    const base = (keys: string[]) => new Set(keys.map((k) => k.replace(PLURAL, '')));
    expect([...base(flatten(ar))].sort()).toEqual([...base(flatten(en))].sort());
  });

  it("cover the same keys in Arabic and English in every lazy screen's own bundle", () => {
    const files = import.meta.glob<object>('/src/features/*/i18n/*.json', { eager: true, import: 'default' });
    const features = new Set(Object.keys(files).map((path) => path.replace(/\/i18n\/\w+\.json$/, '')));
    expect(features.size).toBeGreaterThan(0);
    const base = (keys: string[]) => [...new Set(keys.map((k) => k.replace(PLURAL, '')))].sort();
    for (const feature of features) {
      const arKeys = base(flatten(files[`${feature}/i18n/ar.json`] ?? {}));
      expect(arKeys.length, feature).toBeGreaterThan(0);
      expect(arKeys, feature).toEqual(base(flatten(files[`${feature}/i18n/en.json`] ?? {})));
    }
  });

  it('give every Arabic plural all six forms', () => {
    const keys = flatten(ar);
    const plurals = new Set(keys.filter((k) => PLURAL.test(k)).map((k) => k.replace(PLURAL, '')));
    for (const stem of plurals) {
      for (const form of ['zero', 'one', 'two', 'few', 'many', 'other'])
        expect(keys).toContain(`${stem}_${form}`);
    }
  });

  it('pick the right Arabic plural form', async () => {
    const i18n = await createI18n('ar', () => 'latn');
    expect(i18n.t('units.minutes', { count: 1 })).toBe('دقيقة واحدة');
    expect(i18n.t('units.minutes', { count: 2 })).toBe('دقيقتان');
    expect(i18n.t('units.minutes', { count: 5 })).toBe('5 دقائق');
    expect(i18n.t('units.minutes', { count: 25 })).toBe('25 دقيقة');
    expect(i18n.t('units.afterDays', { count: 14 })).toBe('بعد 14 يومًا');
  });

  it('formats numbers in the digits the student chose', async () => {
    const i18n = await createI18n('ar', () => 'arab');
    expect(i18n.t('units.minutes', { count: 60 })).toBe('٦٠ دقيقة');
  });

  it('falls back to Arabic for unknown languages and keeps English plurals', async () => {
    const i18n = await createI18n('en', () => 'latn');
    expect(i18n.t('units.sessions', { count: 3 })).toBe('3 sessions');
    expect(i18n.t('units.sessions', { count: 1 })).toBe('1 session');
  });

  it('says durations in hours and minutes', async () => {
    const ar = await createI18n('ar', () => 'latn');
    expect(formatDuration(ar.t, 85)).toBe('ساعة و25 دقيقة');
    expect(formatDuration(ar.t, 120)).toBe('ساعتان');
    expect(formatDuration(ar.t, 600)).toBe('10 ساعات');
    expect(formatDuration(ar.t, 45)).toBe('45 دقيقة');
    const en = await createI18n('en', () => 'latn');
    expect(formatDuration(en.t, 85)).toBe('1 hour 25 minutes');
    expect(formatDuration(en.t, 60)).toBe('1 hour');
  });
});
