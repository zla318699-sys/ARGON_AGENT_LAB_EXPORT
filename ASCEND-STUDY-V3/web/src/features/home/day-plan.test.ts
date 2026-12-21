import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { dayPlan, intervalDays, ladderSteps, splitDuration } from './day-plan';

describe('day plan from personal settings', () => {
  it('splits the default hour into focus blocks of 25 minutes', () => {
    expect(dayPlan({ daily_goal_minutes: 60, focus_block_minutes: 25, break_minutes: 5 })).toEqual({
      blocks: 3,
      focusMinutes: 75,
      breakMinutes: 10,
      totalMinutes: 85,
    });
  });

  it('always covers the goal with the fewest whole blocks (property)', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 15, max: 600 }),
        fc.integer({ min: 10, max: 120 }),
        fc.integer({ min: 3, max: 30 }),
        (goal, focus, rest) => {
          const plan = dayPlan({ daily_goal_minutes: goal, focus_block_minutes: focus, break_minutes: rest });
          expect(plan.blocks).toBeGreaterThanOrEqual(1);
          expect(plan.focusMinutes).toBeGreaterThanOrEqual(goal);
          expect((plan.blocks - 1) * focus).toBeLessThan(goal);
          expect(plan.breakMinutes).toBe((plan.blocks - 1) * rest);
          expect(plan.totalMinutes).toBe(plan.focusMinutes + plan.breakMinutes);
        },
      ),
    );
  });
});

describe('review ladder', () => {
  it('reads intervals the way the API validates them', () => {
    expect(intervalDays('1d')).toBe(1);
    expect(intervalDays('2w')).toBe(14);
    expect(intervalDays('1M')).toBe(30);
    expect(intervalDays('0d')).toBeNull();
    expect(intervalDays('3y')).toBeNull();
  });

  it('turns the default schedule into six rising steps', () => {
    const steps = ladderSteps(['1d', '4d', '7d', '14d', '1M', '2M']);
    expect(steps.map((s) => s.days)).toEqual([1, 4, 7, 14, 30, 60]);
    expect(steps.map((s) => s.unit)).toEqual(['d', 'd', 'd', 'd', 'M', 'M']);
    expect(steps[0]!.rise).toBeGreaterThan(0);
    expect(steps.at(-1)!.rise).toBe(1);
  });

  it('rises monotonically for any increasing schedule (property)', () => {
    fc.assert(
      fc.property(
        fc.uniqueArray(fc.integer({ min: 1, max: 365 }), { minLength: 1, maxLength: 12 }),
        (days) => {
          const sorted = [...days].sort((a, b) => a - b);
          const steps = ladderSteps(sorted.map((d) => `${d}d`));
          for (let i = 1; i < steps.length; i += 1)
            expect(steps[i]!.rise).toBeGreaterThan(steps[i - 1]!.rise);
          expect(steps.every((s) => s.rise > 0 && s.rise <= 1)).toBe(true);
        },
      ),
    );
  });
});

describe('splitDuration', () => {
  it('splits minutes into whole hours and the minutes left over', () => {
    expect(splitDuration(85)).toEqual({ hours: 1, minutes: 25 });
    expect(splitDuration(120)).toEqual({ hours: 2, minutes: 0 });
    expect(splitDuration(45)).toEqual({ hours: 0, minutes: 45 });
  });
});
