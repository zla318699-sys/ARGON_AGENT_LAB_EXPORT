/**
 * Motion engine (spec 19): the durations and easings of tokens.css for code that animates from
 * script, and the two decisions every animation depends on: may it move, and can this device afford
 * heavy effects. src/ds/motion.test.ts keeps these values equal to the stylesheet's.
 */
import { useSyncExternalStore } from 'react';

/** Milliseconds. The three base durations; `celebrate` is only for real achievements. */
export const DURATION = { micro: 110, component: 180, screen: 240, celebrate: 640 } as const;

/** The control points of the main curve (ease-out quint), for drawing it. */
export const EASE_OUT_CURVE = [0.22, 1, 0.36, 1] as const;

export const EASE = {
  /** Everything that answers the student: arrive fast, settle gently. */
  out: `cubic-bezier(${EASE_OUT_CURVE.join(', ')})`,
  /** A small overshoot for a pop (a badge, a correct answer); never a bounce. */
  emphasis: 'cubic-bezier(0.34, 1.36, 0.64, 1)',
  /** Breathing and floating. */
  inOut: 'cubic-bezier(0.37, 0, 0.63, 1)',
} as const;

export type MotionSetting = 'system' | 'on' | 'off';

/** The student's reduce-motion setting wins; "system" defers to the operating system. */
export function resolveMotion(setting: MotionSetting, systemPrefersReduced: boolean): 'full' | 'reduce' {
  if (setting === 'on') return 'reduce';
  if (setting === 'off') return 'full';
  return systemPrefersReduced ? 'reduce' : 'full';
}

export interface DeviceHints {
  deviceMemory?: number;
  hardwareConcurrency?: number;
  saveData?: boolean;
}

interface NavigatorLike {
  deviceMemory?: number;
  hardwareConcurrency?: number;
  connection?: { saveData?: boolean };
}

/** Reads what the browser tells about the device; browsers that say nothing leave a hint out. */
export function readDeviceHints(nav: NavigatorLike): DeviceHints {
  const hints: DeviceHints = {};
  if (typeof nav.deviceMemory === 'number') hints.deviceMemory = nav.deviceMemory;
  if (typeof nav.hardwareConcurrency === 'number') hints.hardwareConcurrency = nav.hardwareConcurrency;
  if (typeof nav.connection?.saveData === 'boolean') hints.saveData = nav.connection.saveData;
  return hints;
}

/**
 * Adaptive quality (spec 19 and 28): low when the student asks for it, or when the device has 2 GB of
 * memory or less, two cores or fewer, or asks to save data. Unknown hints never count as weak.
 */
export function resolvePerformance(studentAskedLow: boolean, hints: DeviceHints): 'high' | 'low' {
  if (studentAskedLow) return 'low';
  if (hints.saveData === true) return 'low';
  if (hints.deviceMemory !== undefined && hints.deviceMemory <= 2) return 'low';
  if (hints.hardwareConcurrency !== undefined && hints.hardwareConcurrency <= 2) return 'low';
  return 'high';
}

const REDUCED_QUERY = '(prefers-reduced-motion: reduce)';

function systemPrefersReduced(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia(REDUCED_QUERY).matches;
}

function reducedNow(): boolean {
  const setting = document.documentElement.dataset['motion'];
  if (setting === 'reduce') return true;
  if (setting === 'full') return false;
  return systemPrefersReduced();
}

function subscribe(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-motion'] });
  const query = typeof window.matchMedia === 'function' ? window.matchMedia(REDUCED_QUERY) : undefined;
  query?.addEventListener('change', onChange);
  return () => {
    observer.disconnect();
    query?.removeEventListener('change', onChange);
  };
}

/** True while movement should stay still: the student's setting, else the system preference. */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(subscribe, reducedNow, () => false);
}
