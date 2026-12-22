import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import type { PersonalSettings } from '@/api/queries';
import { readDeviceHints, resolvePerformance } from '@/ds/motion';

import { useUiStore } from './ui-store';

/**
 * Applies the student's server-side display settings to this page (digits, motion, performance).
 * Low performance mode also turns itself on for a weak or data-saving device (spec 19 and 28).
 */
export function useApplySettings(settings: PersonalSettings | undefined): void {
  const { i18n } = useTranslation();
  const setNumerals = useUiStore((s) => s.setNumerals);

  useEffect(() => {
    if (!settings) return;
    const html = document.documentElement;
    if (settings.reduce_motion === 'on') html.dataset['motion'] = 'reduce';
    else if (settings.reduce_motion === 'off') html.dataset['motion'] = 'full';
    else delete html.dataset['motion'];
    if (resolvePerformance(settings.low_performance_mode, readDeviceHints(navigator)) === 'low')
      html.dataset['perf'] = 'low';
    else delete html.dataset['perf'];
    const numerals = settings.numerals ?? 'latn';
    if (useUiStore.getState().numerals !== numerals) {
      setNumerals(numerals);
      // Re-render translated text so formatted numbers pick up the new digits.
      void i18n.changeLanguage(i18n.language);
    }
  }, [settings, setNumerals, i18n]);

  useEffect(
    () => () => {
      delete document.documentElement.dataset['motion'];
      delete document.documentElement.dataset['perf'];
    },
    [],
  );
}
