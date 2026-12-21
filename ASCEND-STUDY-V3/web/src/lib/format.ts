/** Locale-aware formatting. Digits follow the student's setting (spec 9.6, default Western). */
import type { Language } from '@/app/ui-store';

export type Numerals = 'latn' | 'arab';

const LOCALES: Record<Language, string> = { ar: 'ar-EG', en: 'en-GB' };

export function formatNumber(
  value: number,
  language: Language,
  numerals: Numerals,
  options: Intl.NumberFormatOptions = {},
): string {
  return new Intl.NumberFormat(LOCALES[language], { numberingSystem: numerals, ...options }).format(value);
}

/** "23:30" -> "11:30 م" / "11:30 pm", in the chosen digits. */
export function formatClock(clock: string, language: Language, numerals: Numerals): string {
  const [hours, minutes] = clock.split(':').map(Number);
  const moment = Date.UTC(2000, 0, 1, hours ?? 0, minutes ?? 0);
  return new Intl.DateTimeFormat(language === 'ar' ? 'ar-EG' : 'en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: 'UTC',
    numberingSystem: numerals,
  }).format(moment);
}

export function formatDate(
  iso: string,
  language: Language,
  numerals: Numerals,
  timeZone?: string,
  extra: Pick<Intl.DateTimeFormatOptions, 'weekday'> = {},
): string {
  return new Intl.DateTimeFormat(LOCALES[language], {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    numberingSystem: numerals,
    ...extra,
    ...(timeZone ? { timeZone } : {}),
  }).format(new Date(iso));
}

export type Greeting = 'morning' | 'afternoon' | 'evening';

export function greetingFor(hour: number): Greeting {
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 18) return 'afternoon';
  return 'evening';
}

export function hourInZone(date: Date, timeZone: string): number {
  const hour = new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone }).format(date);
  return Number(hour);
}
