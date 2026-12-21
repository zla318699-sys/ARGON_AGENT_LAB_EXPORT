/**
 * The settings form keeps what the student types as text and turns it into PersonalSettings only
 * on save. Rules mirror the API (api/ascend_api/modules/identity/schemas.py); the server checks
 * them again, so these are for clear, early messages, not for trust.
 */
import type { PersonalSettings } from '@/api/queries';
import {
  DEFAULT_REVIEW_SCHEDULE,
  intervalDays,
  type IntervalUnit,
  parseInterval,
} from '@/features/home/day-plan';
import { normalizeDigits } from '@/lib/text';

export const LIMITS = {
  daily_goal_minutes: { min: 15, max: 600 },
  focus_block_minutes: { min: 10, max: 120 },
  break_minutes: { min: 3, max: 30 },
} as const;
export type NumberField = keyof typeof LIMITS;

export const MAX_STEPS = 12;
export const STEP_AMOUNT = { min: 1, max: 999 } as const;
export const MAX_SCHEDULE_DAYS = 365;

export interface StepDraft {
  amount: string;
  unit: IntervalUnit;
}

export type SettingsDraft = Omit<
  PersonalSettings,
  NumberField | 'review_schedule' | 'study_windows' | 'sleep_start' | 'sleep_end' | 'timezone'
> &
  Record<NumberField | 'sleep_start' | 'sleep_end' | 'timezone', string> & { steps: StepDraft[] };

export interface FieldError {
  /** i18n key of the message. */
  key: string;
  values?: Record<string, number>;
  /** For the schedule: which step to point at. */
  index?: number;
}

export type DraftErrors = Partial<
  Record<NumberField | 'sleep_start' | 'sleep_end' | 'timezone' | 'steps', FieldError>
>;

export type DraftResult = { value: PersonalSettings; errors: null } | { value: null; errors: DraftErrors };

const CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/;

/** A whole number between min and max, typed in any digits; otherwise null. */
export function parseWholeNumber(raw: string, min: number, max: number): number | null {
  const text = normalizeDigits(raw).trim();
  if (!/^\d{1,4}$/.test(text)) return null;
  const value = Number(text);
  return value >= min && value <= max ? value : null;
}

export function stepsFrom(schedule: readonly string[]): StepDraft[] {
  return schedule.flatMap((interval) => {
    const step = parseInterval(interval);
    return step ? [{ amount: String(step.amount), unit: step.unit }] : [];
  });
}

export function draftFrom(settings: PersonalSettings): SettingsDraft {
  const { review_schedule, study_windows: _windows, ...rest } = settings;
  return {
    ...rest,
    daily_goal_minutes: String(settings.daily_goal_minutes),
    focus_block_minutes: String(settings.focus_block_minutes),
    break_minutes: String(settings.break_minutes),
    steps: stepsFrom(review_schedule ?? DEFAULT_REVIEW_SCHEDULE),
  };
}

function scheduleFrom(steps: readonly StepDraft[]): { schedule: string[] } | { error: FieldError } {
  if (steps.length < 1 || steps.length > MAX_STEPS) {
    return { error: { key: 'settings.scheduleCount', values: { min: 1, max: MAX_STEPS } } };
  }
  const schedule: string[] = [];
  let previous = 0;
  for (const [index, step] of steps.entries()) {
    const amount = parseWholeNumber(step.amount, STEP_AMOUNT.min, STEP_AMOUNT.max);
    if (amount === null)
      return { error: { key: 'settings.scheduleInvalid', values: { ...STEP_AMOUNT }, index } };
    const interval = `${amount}${step.unit}`;
    const days = intervalDays(interval) ?? 0;
    if (days <= previous)
      return { error: { key: 'settings.scheduleMustGrow', values: { step: index + 1 }, index } };
    if (days > MAX_SCHEDULE_DAYS) return { error: { key: 'settings.scheduleMax', index } };
    schedule.push(interval);
    previous = days;
  }
  return { schedule };
}

/** Validates the draft; on success returns full settings with untouched fields kept from base. */
export function settingsFrom(draft: SettingsDraft, base: PersonalSettings): DraftResult {
  const errors: DraftErrors = {};
  const numbers = {} as Record<NumberField, number>;
  for (const field of Object.keys(LIMITS) as NumberField[]) {
    const { min, max } = LIMITS[field];
    const value = parseWholeNumber(draft[field], min, max);
    if (value === null) errors[field] = { key: 'settings.invalidNumber', values: { min, max } };
    else numbers[field] = value;
  }
  for (const field of ['sleep_start', 'sleep_end'] as const) {
    if (!CLOCK.test(draft[field])) errors[field] = { key: 'settings.invalidTime' };
  }
  if (!draft.timezone.trim()) errors.timezone = { key: 'settings.timezoneRequired' };
  const schedule = scheduleFrom(draft.steps);
  if ('error' in schedule) errors.steps = schedule.error;

  if (Object.keys(errors).length > 0 || 'error' in schedule) return { value: null, errors };

  const { steps: _steps, ...rest } = draft;
  return {
    value: {
      ...base,
      ...rest,
      ...numbers,
      timezone: draft.timezone.trim(),
      review_schedule: schedule.schedule,
    },
    errors: null,
  };
}
