import type { TFunction } from 'i18next';

import { splitDuration } from '@/features/home/day-plan';

/** "85" -> "ساعة و25 دقيقة" / "1 hour 25 minutes", with correct plural forms in both languages. */
export function formatDuration(t: TFunction, totalMinutes: number): string {
  const { hours, minutes } = splitDuration(totalMinutes);
  if (hours === 0) return t('units.minutes', { count: minutes });
  if (minutes === 0) return t('units.hours', { count: hours });
  return t('units.duration', {
    hours: t('units.hours', { count: hours }),
    minutes: t('units.minutes', { count: minutes }),
  });
}
