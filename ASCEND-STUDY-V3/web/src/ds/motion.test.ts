import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  DURATION,
  EASE,
  readDeviceHints,
  resolveMotion,
  resolvePerformance,
  useReducedMotion,
} from './motion';

const tokensCss = readFileSync(resolve(import.meta.dirname, 'tokens.css'), 'utf8');
/** The first declaration of a token: the full-motion value in the :root block. */
const token = (name: string) => new RegExp(`--${name}:\\s*([^;]+);`).exec(tokensCss)?.[1];

describe('motion tokens', () => {
  it('keeps the three base durations of the brief', () => {
    expect([DURATION.micro, DURATION.component, DURATION.screen]).toEqual([110, 180, 240]);
  });

  it('script and stylesheet use the same durations and easings', () => {
    expect(`${DURATION.micro}ms`).toBe(token('duration-micro'));
    expect(`${DURATION.component}ms`).toBe(token('duration-component'));
    expect(`${DURATION.screen}ms`).toBe(token('duration-screen'));
    expect(`${DURATION.celebrate}ms`).toBe(token('duration-celebrate'));
    expect(EASE.out).toBe(token('ease-out-quint'));
    expect(EASE.emphasis).toBe(token('ease-emphasis'));
    expect(EASE.inOut).toBe(token('ease-in-out'));
  });
});

describe('resolveMotion', () => {
  it.each([
    ['on', false, 'reduce'],
    ['on', true, 'reduce'],
    ['off', true, 'full'],
    ['off', false, 'full'],
    ['system', true, 'reduce'],
    ['system', false, 'full'],
  ] as const)(
    'setting %s, with the system asking for less motion: %s, gives %s',
    (setting, system, expected) => {
      expect(resolveMotion(setting, system)).toBe(expected);
    },
  );
});

describe('resolvePerformance', () => {
  it("honours the student's low performance setting", () => {
    expect(resolvePerformance(true, { deviceMemory: 16, hardwareConcurrency: 16 })).toBe('low');
  });

  it.each([{ deviceMemory: 2 }, { hardwareConcurrency: 2 }, { saveData: true }])(
    'drops to low on a weak or data-saving device: %o',
    (hints) => {
      expect(resolvePerformance(false, hints)).toBe('low');
    },
  );

  it('stays high on a capable device, and when the browser says nothing', () => {
    expect(resolvePerformance(false, { deviceMemory: 8, hardwareConcurrency: 8, saveData: false })).toBe(
      'high',
    );
    expect(resolvePerformance(false, {})).toBe('high');
  });

  it('reads only the hints the browser offers', () => {
    expect(
      readDeviceHints({ deviceMemory: 4, hardwareConcurrency: 6, connection: { saveData: true } }),
    ).toEqual({
      deviceMemory: 4,
      hardwareConcurrency: 6,
      saveData: true,
    });
    expect(readDeviceHints({})).toEqual({});
  });
});

describe('useReducedMotion', () => {
  afterEach(() => {
    delete document.documentElement.dataset['motion'];
  });

  it('follows the setting written on the page, as it changes', async () => {
    document.documentElement.dataset['motion'] = 'reduce';
    const { result } = renderHook(() => useReducedMotion());
    expect(result.current).toBe(true);
    act(() => {
      document.documentElement.dataset['motion'] = 'full';
    });
    await waitFor(() => expect(result.current).toBe(false));
  });

  it('asks the system when the student left it to the system', () => {
    vi.stubGlobal(
      'matchMedia',
      (query: string) =>
        ({
          matches: query === '(prefers-reduced-motion: reduce)',
          media: query,
          addEventListener: () => undefined,
          removeEventListener: () => undefined,
        }) as unknown as MediaQueryList,
    );
    const { result } = renderHook(() => useReducedMotion());
    expect(result.current).toBe(true);
  });
});
