/**
 * Screens for the visual review (decision D-013 stays open until Zain approves a look). Runs only
 * with ASCEND_E2E_SCREENSHOTS=1 and writes JPEGs to test-results/screens/, which the next run clears;
 * docs/design/DESIGN-DIRECTION.md names the ones kept in docs/design/screens/.
 */
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

import { expect, test, type Browser, type Page } from '@playwright/test';

import { accounts, addNewcomer, greeting, PASSWORD, settle, statePath } from './support';

const OUT = resolve(import.meta.dirname, '..', 'test-results', 'screens');
type Variant = readonly ['ar' | 'en', 'dark' | 'light', number];

/** Each screen in both reading directions at a phone and a desktop width, both themes covered. */
const VARIANTS: readonly Variant[] = [
  ['ar', 'dark', 375],
  ['ar', 'light', 1440],
  ['en', 'light', 375],
  ['en', 'dark', 1440],
];

const firstScreen = (width: number) => (width < 600 ? 812 : 900);

async function open(browser: Browser, baseURL: string, [language, theme, width]: Variant, signedIn: boolean) {
  const context = await browser.newContext({
    baseURL,
    viewport: { width, height: firstScreen(width) },
    deviceScaleFactor: 2,
    locale: language === 'ar' ? 'ar-EG' : 'en-GB',
    timezoneId: 'Africa/Cairo',
    storageState: signedIn ? statePath('student') : undefined,
    // No service worker: its one-off "ready to work offline" toast is not part of any screen. (A
    // stylesheet that hides toasts would not help: the app's CSP blocks injected inline styles.)
    serviceWorkers: 'block',
  });
  await context.addInitScript(
    ([l, t]) => {
      localStorage.setItem('ascend.lang', l);
      localStorage.setItem('ascend.theme', t);
    },
    [language, theme] as const,
  );
  return context;
}

/**
 * A full-page capture stitches scrolled frames and leaves fixed layers (the bottom bar, the backdrop,
 * the sidebar) where they sat in the first frame. Growing the viewport to the page's height instead
 * shows the whole page with those layers where a reader at the bottom of the page would see them.
 * The pointer moves off the page first, so no control shows a hover it would not have at rest.
 */
async function shoot(page: Page, name: string, [language, theme, width]: Variant) {
  await page.mouse.move(0, 0);
  await settle(page);
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  await page.setViewportSize({ width, height: Math.max(height, firstScreen(width)) });
  await settle(page);
  mkdirSync(OUT, { recursive: true });
  await page.screenshot({ path: resolve(OUT, `${name}-${language}-${theme}-${width}.jpg`), quality: 85 });
}

const heading = (page: Page) => expect(page.getByRole('heading', { level: 1 })).toBeVisible();

/** The interface strings these captures press or wait for, in both languages. */
const LABELS = {
  ar: {
    email: 'البريد الإلكتروني',
    password: 'كلمة المرور',
    signIn: 'سجّل الدخول',
    chooser: 'اختر المعهد',
    chooseOwn: 'اختر كلمة مرور خاصة بك',
    menu: 'افتح قائمة الحساب',
  },
  en: {
    email: 'Email',
    password: 'Password',
    signIn: 'Sign in',
    chooser: 'Choose an institute',
    chooseOwn: 'Choose your own password',
    menu: 'Open account menu',
  },
} as const;

const SCREENS: { name: string; path: string; signedIn: boolean }[] = [
  { name: 'login', path: '/login', signedIn: false },
  { name: 'home', path: '/', signedIn: true },
  { name: 'settings', path: '/settings', signedIn: true },
  { name: 'session-ended', path: '/session-expired', signedIn: false },
  { name: 'design-system', path: '/design-system', signedIn: false },
];

for (const screen of SCREENS) {
  test(`capture ${screen.name}`, async ({ browser, baseURL }) => {
    for (const variant of VARIANTS) {
      const context = await open(browser, baseURL ?? '', variant, screen.signedIn);
      const page = await context.newPage();
      await page.goto(screen.path);
      await heading(page);
      await shoot(page, screen.name, variant);
      await context.close();
    }
  });
}

test('capture institute chooser', async ({ browser, baseURL }) => {
  for (const variant of VARIANTS) {
    const context = await open(browser, baseURL ?? '', variant, false);
    const page = await context.newPage();
    const label = LABELS[variant[0]];
    // The teacher works in both demo institutes, so signing in leads to the chooser.
    await page.goto('/login');
    await page.getByLabel(label.email).fill(accounts.teacher.email);
    await page.getByLabel(label.password, { exact: true }).fill(PASSWORD);
    await page.getByRole('button', { name: label.signIn }).click();
    await expect(page.getByRole('heading', { name: label.chooser })).toBeVisible();
    await shoot(page, 'institute-chooser', variant);
    await context.close();
  }
});

test('capture account menu', async ({ browser, baseURL }) => {
  for (const variant of VARIANTS) {
    const context = await open(browser, baseURL ?? '', variant, true);
    const page = await context.newPage();
    await page.goto('/');
    await expect(greeting(page, accounts.student.name)).toBeVisible();
    await page.getByRole('button', { name: LABELS[variant[0]].menu }).click();
    await expect(page.getByRole('menu')).toBeVisible();
    await shoot(page, 'account-menu', variant);
    await context.close();
  }
});

test('capture choosing your own password', async ({ browser, baseURL }) => {
  const newcomer = await addNewcomer(browser, baseURL);
  for (const variant of VARIANTS) {
    const context = await open(browser, baseURL ?? '', variant, false);
    const page = await context.newPage();
    const label = LABELS[variant[0]];
    // Signing in with the password the administrator handed over leads here and nowhere else.
    await page.goto('/login');
    await page.getByLabel(label.email).fill(newcomer.email);
    await page.getByLabel(label.password, { exact: true }).fill(newcomer.temporary);
    await page.getByRole('button', { name: label.signIn }).click();
    await expect(page.getByRole('heading', { name: label.chooseOwn })).toBeVisible();
    await shoot(page, 'choose-password', variant);
    await context.close();
  }
});
