import { describe, expect, it } from 'vitest';

import { formatClock, formatDate, formatNumber, greetingFor, hourInZone } from './format';

describe('number formatting (spec 9.6: Western digits by default, Arabic-Indic on request)', () => {
  it('uses Western digits in Arabic by default', () => {
    expect(formatNumber(1250, 'ar', 'latn')).toBe('1,250');
  });

  it('uses Arabic-Indic digits when the student picks them', () => {
    expect(formatNumber(60, 'ar', 'arab')).toBe('٦٠');
  });

  it('formats English with Western digits', () => {
    expect(formatNumber(25, 'en', 'latn')).toBe('25');
  });
});

describe('clock times', () => {
  it('shows a 12-hour time with an Arabic day-period', () => {
    expect(formatClock('23:30', 'ar', 'latn')).toMatch(/^11:30\s?م$/u);
    expect(formatClock('07:00', 'ar', 'arab')).toMatch(/^٧:٠٠\s?ص$/u);
  });

  it('shows an English 12-hour time', () => {
    expect(formatClock('23:30', 'en', 'latn').toLowerCase()).toMatch(/^11:30\s?pm$/u);
  });
});

describe('greeting by hour in the student timezone', () => {
  it.each([
    [5, 'morning'],
    [11, 'morning'],
    [12, 'afternoon'],
    [17, 'afternoon'],
    [18, 'evening'],
    [2, 'evening'],
  ] as const)('%i:00 is %s', (hour, expected) => {
    expect(greetingFor(hour)).toBe(expected);
  });

  it('reads the hour in the given timezone', () => {
    const noonUtc = new Date(Date.UTC(2026, 11, 21, 12, 0));
    expect(hourInZone(noonUtc, 'UTC')).toBe(12);
    expect(hourInZone(noonUtc, 'Africa/Cairo')).toBe(14);
  });
});

describe('formatDate with extra parts', () => {
  it('can name the weekday, in the reader’s language and digits', () => {
    const iso = '2026-12-20T10:00:00Z';
    expect(formatDate(iso, 'en', 'latn', 'Africa/Cairo', { weekday: 'long' })).toBe(
      'Sunday, 20 December 2026',
    );
    expect(formatDate(iso, 'ar', 'arab', 'Africa/Cairo', { weekday: 'long' })).toBe('الأحد، ٢٠ ديسمبر ٢٠٢٦');
  });
});
