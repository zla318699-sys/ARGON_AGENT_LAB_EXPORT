/**
 * Strings that only one lazy screen uses travel with that screen, not in ar.json and en.json,
 * which every visitor downloads with the first page (spec 16: initial JS under 200 KB).
 */
import type { i18n as I18n } from 'i18next';
import { useTranslation } from 'react-i18next';

import type { Language } from '@/app/ui-store';

export type Bundle = Readonly<Record<Language, Record<string, unknown>>>;

const added = new WeakMap<I18n, WeakSet<Bundle>>();

/** Adds a screen's strings in both languages, once per i18n instance, before the screen reads them. */
export function useBundle(bundle: Bundle): void {
  const { i18n } = useTranslation();
  let seen = added.get(i18n);
  if (!seen) {
    seen = new WeakSet();
    added.set(i18n, seen);
  }
  if (seen.has(bundle)) return;
  for (const language of ['ar', 'en'] as const)
    i18n.addResourceBundle(language, 'translation', bundle[language], true, false);
  seen.add(bundle);
}
