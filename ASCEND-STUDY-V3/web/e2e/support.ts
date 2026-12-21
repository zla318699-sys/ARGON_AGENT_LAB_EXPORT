/** Shared helpers for the browser suite. Accounts are the synthetic demo seed (*.invalid addresses). */
import { join } from 'node:path';

import { expect, type BrowserContext, type Page } from '@playwright/test';

export const PASSWORD = process.env.ASCEND_E2E_PASSWORD ?? '';
const STATE_DIR = process.env.ASCEND_E2E_STATE_DIR ?? '';

export const accounts = {
  student: { email: 'student@demo.ascend.invalid', name: 'طالب تجريبي' },
  admin: { email: 'admin@demo.ascend.invalid', name: 'مدير تجريبي' },
  // Works in both demo institutes, so signing in shows the institute chooser.
  teacher: { email: 'teacher@demo.ascend.invalid', name: 'معلم تجريبي' },
  owner2: { email: 'owner2@demo.ascend.invalid', name: 'مالك المسار التجريبي' },
} as const;

export const SECOND_TENANT = 'أكاديمية المسار التجريبية';

/** Where the setup project saves a signed-in browser state for reuse. Deleted after every run. */
export function statePath(name: string): string {
  if (!STATE_DIR) throw new Error('ASCEND_E2E_STATE_DIR is not set: run the suite with `npm run e2e`.');
  return join(STATE_DIR, `${name}.json`);
}

export const greeting = (page: Page, name: string) =>
  page.getByRole('heading', { level: 1, name: new RegExp(name) });

export async function signIn(page: Page, email: string, password = PASSWORD): Promise<void> {
  await page.goto('/login');
  await page.getByLabel('البريد الإلكتروني').fill(email);
  await page.getByLabel('كلمة المرور', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'سجّل الدخول' }).click();
}

export async function sessionCookie(context: BrowserContext) {
  return (await context.cookies()).find((cookie) => cookie.name === '__Host-ascend_session');
}

/** Theme and language are the only things the app keeps in web storage; tests set them up front. */
export async function usePreferences(page: Page, theme: 'dark' | 'light', language: 'ar' | 'en' = 'ar') {
  await page.addInitScript(
    ([t, l]) => {
      localStorage.setItem('ascend.theme', t);
      localStorage.setItem('ascend.lang', l);
    },
    [theme, language] as const,
  );
}

/** Animations change colours mid-flight; measure the page at rest. */
export async function settle(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  await expect
    .poll(() => page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length))
    .toBe(0);
}
