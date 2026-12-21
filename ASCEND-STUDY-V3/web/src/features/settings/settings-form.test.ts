import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import type { PersonalSettings } from '@/api/queries';

import {
  draftFrom,
  LIMITS,
  MAX_STEPS,
  parseWholeNumber,
  settingsFrom,
  type SettingsDraft,
} from './settings-form';

const DEFAULTS: PersonalSettings = {
  numerals: 'latn',
  timezone: 'Africa/Cairo',
  review_schedule: ['1d', '4d', '7d', '14d', '1M', '2M'],
  daily_goal_minutes: 60,
  study_windows: [{ start: '16:00', end: '18:00' }],
  sleep_start: '23:30',
  sleep_end: '07:00',
  focus_block_minutes: 25,
  break_minutes: 5,
  low_performance_mode: false,
  reduce_motion: 'system',
  draft_storage_consent: false,
  explanation_style: 'egyptian_simple',
};

const edit = (change: Partial<SettingsDraft>): SettingsDraft => ({ ...draftFrom(DEFAULTS), ...change });

describe('parseWholeNumber', () => {
  it('accepts whole numbers in range, in any digits, around spaces', () => {
    expect(parseWholeNumber('60', 15, 600)).toBe(60);
    expect(parseWholeNumber(' ٩٠ ', 15, 600)).toBe(90);
  });

  it('refuses fractions, signs, words and values out of range', () => {
    for (const raw of ['', '12.5', '-20', 'ستين', '14', '601', '1e2']) {
      expect(parseWholeNumber(raw, 15, 600), raw).toBeNull();
    }
  });
});

describe('settings draft', () => {
  it('splits the review schedule into editable steps', () => {
    expect(draftFrom(DEFAULTS).steps).toEqual([
      { amount: '1', unit: 'd' },
      { amount: '4', unit: 'd' },
      { amount: '7', unit: 'd' },
      { amount: '14', unit: 'd' },
      { amount: '1', unit: 'M' },
      { amount: '2', unit: 'M' },
    ]);
  });

  it('round-trips unchanged settings, keeping fields the form does not edit', () => {
    expect(settingsFrom(draftFrom(DEFAULTS), DEFAULTS)).toEqual({ value: DEFAULTS, errors: null });
  });

  it('reads numbers typed in Arabic-Indic digits', () => {
    const result = settingsFrom(edit({ daily_goal_minutes: '٩٠', break_minutes: '١٠' }), DEFAULTS);
    expect(result.value?.daily_goal_minutes).toBe(90);
    expect(result.value?.break_minutes).toBe(10);
  });

  it('names the allowed range of a number that is out of it', () => {
    const result = settingsFrom(edit({ daily_goal_minutes: '10', focus_block_minutes: '12.5' }), DEFAULTS);
    expect(result.value).toBeNull();
    expect(result.errors?.daily_goal_minutes).toEqual({
      key: 'settings.invalidNumber',
      values: { min: 15, max: 600 },
    });
    expect(result.errors?.focus_block_minutes).toEqual({
      key: 'settings.invalidNumber',
      values: { min: 10, max: 120 },
    });
    expect(result.errors?.break_minutes).toBeUndefined();
  });

  it('refuses a review step that is not further than the one before it', () => {
    const steps = [
      { amount: '1', unit: 'd' },
      { amount: '1', unit: 'w' },
      { amount: '7', unit: 'd' },
    ] as const;
    const result = settingsFrom(edit({ steps: [...steps] }), DEFAULTS);
    expect(result.errors?.steps).toEqual({ key: 'settings.scheduleMustGrow', values: { step: 3 }, index: 2 });
  });

  it('refuses a schedule that reaches past one year', () => {
    const result = settingsFrom(
      edit({
        steps: [
          { amount: '1', unit: 'd' },
          { amount: '13', unit: 'M' },
        ],
      }),
      DEFAULTS,
    );
    expect(result.errors?.steps).toEqual({ key: 'settings.scheduleMax', index: 1 });
  });

  it('refuses step amounts outside 1-999 and an empty or oversized schedule', () => {
    expect(settingsFrom(edit({ steps: [{ amount: '0', unit: 'd' }] }), DEFAULTS).errors?.steps).toEqual({
      key: 'settings.scheduleInvalid',
      values: { min: 1, max: 999 },
      index: 0,
    });
    expect(settingsFrom(edit({ steps: [] }), DEFAULTS).errors?.steps?.key).toBe('settings.scheduleCount');
    const many = Array.from({ length: MAX_STEPS + 1 }, (_, i) => ({
      amount: String(i + 1),
      unit: 'd' as const,
    }));
    expect(settingsFrom(edit({ steps: many }), DEFAULTS).errors?.steps?.key).toBe('settings.scheduleCount');
  });

  it('writes a valid schedule back in the API form', () => {
    const steps = [
      { amount: '٢', unit: 'd' },
      { amount: '2', unit: 'w' },
      { amount: '3', unit: 'M' },
    ] as const;
    expect(settingsFrom(edit({ steps: [...steps] }), DEFAULTS).value?.review_schedule).toEqual([
      '2d',
      '2w',
      '3M',
    ]);
  });

  it('refuses times that are not HH:MM and an empty time zone', () => {
    const result = settingsFrom(edit({ sleep_start: '7', sleep_end: '24:00', timezone: '' }), DEFAULTS);
    expect(result.errors?.sleep_start?.key).toBe('settings.invalidTime');
    expect(result.errors?.sleep_end?.key).toBe('settings.invalidTime');
    expect(result.errors?.timezone?.key).toBe('settings.timezoneRequired');
  });

  it('accepts every whole number inside each limit', () => {
    const inRange = (field: keyof typeof LIMITS) =>
      fc.integer({ min: LIMITS[field].min, max: LIMITS[field].max });
    fc.assert(
      fc.property(
        inRange('daily_goal_minutes'),
        inRange('focus_block_minutes'),
        inRange('break_minutes'),
        (goal, focus, rest) => {
          const result = settingsFrom(
            edit({
              daily_goal_minutes: String(goal),
              focus_block_minutes: String(focus),
              break_minutes: String(rest),
            }),
            DEFAULTS,
          );
          return (
            result.value?.daily_goal_minutes === goal &&
            result.value.focus_block_minutes === focus &&
            result.value.break_minutes === rest
          );
        },
      ),
    );
  });
});
