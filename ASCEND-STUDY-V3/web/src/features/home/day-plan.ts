/** Pure planning helpers behind the home screen, computed from the student's own settings. */

export interface PlanInput {
  daily_goal_minutes: number;
  focus_block_minutes: number;
  break_minutes: number;
}

export interface DayPlan {
  blocks: number;
  focusMinutes: number;
  breakMinutes: number;
  totalMinutes: number;
}

/** The fewest whole focus blocks that cover the daily goal, with a break between blocks. */
export function dayPlan({ daily_goal_minutes, focus_block_minutes, break_minutes }: PlanInput): DayPlan {
  const blocks = Math.max(1, Math.ceil(daily_goal_minutes / focus_block_minutes));
  const focusMinutes = blocks * focus_block_minutes;
  const breakMinutes = (blocks - 1) * break_minutes;
  return { blocks, focusMinutes, breakMinutes, totalMinutes: focusMinutes + breakMinutes };
}

/** The standard schedule of spec section 7: 1, 4, 7 and 14 days, then one and two months. */
export const DEFAULT_REVIEW_SCHEDULE = ['1d', '4d', '7d', '14d', '1M', '2M'] as const;

const UNIT_DAYS = { d: 1, w: 7, M: 30 } as const;
export type IntervalUnit = keyof typeof UNIT_DAYS;

const INTERVAL = /^([1-9]\d{0,2})([dwM])$/;

/** Mirrors the API rule: 1-999 followed by d, w or M ("4d", "2w", "1M"). */
export function parseInterval(value: string): { amount: number; unit: IntervalUnit } | null {
  const match = INTERVAL.exec(value);
  if (!match) return null;
  const [, amount = '', unit = ''] = match;
  return { amount: Number(amount), unit: unit as IntervalUnit };
}

export function intervalDays(value: string): number | null {
  const parsed = parseInterval(value);
  return parsed ? parsed.amount * UNIT_DAYS[parsed.unit] : null;
}

export interface LadderStep {
  interval: string;
  amount: number;
  unit: IntervalUnit;
  days: number;
  /** Height of the step, 0-1, on a log scale so the early, close reviews stay readable. */
  rise: number;
}

export function ladderSteps(schedule: readonly string[]): LadderStep[] {
  const parsed = schedule.flatMap((interval) => {
    const step = parseInterval(interval);
    return step ? [{ interval, ...step, days: step.amount * UNIT_DAYS[step.unit] }] : [];
  });
  const top = Math.log2(Math.max(...parsed.map((s) => s.days), 1) + 1);
  return parsed.map((step) => ({ ...step, rise: Math.log2(step.days + 1) / top }));
}

export function splitDuration(totalMinutes: number): { hours: number; minutes: number } {
  return { hours: Math.floor(totalMinutes / 60), minutes: totalMinutes % 60 };
}
