/**
 * axe on every screen of this slice, in both themes, at 360, 768 and 1280 px (spec 18):
 * no serious or critical violation is allowed. Lesser findings are printed for the record.
 */
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

import { accounts, addNewcomer, greeting, settle, signIn, statePath } from './support';

const WIDTHS = [360, 768, 1280] as const;
const THEMES = ['dark', 'light'] as const;
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

interface Finding {
  where: string;
  rule: string;
  impact: string | null | undefined;
  targets: string[];
}

/** Scans one screen at every width and theme; returns serious and critical findings. The theme is
 * switched the way the app stores it (web storage, read before first paint) and the page reloaded. */
async function scanEverywhere(page: Page, screen: string, ready: (page: Page) => Promise<void>) {
  const blocking: Finding[] = [];
  const minor = new Set<string>();
  for (const theme of THEMES) {
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 });
      await page.evaluate((t) => localStorage.setItem('ascend.theme', t), theme);
      await page.reload();
      await ready(page);
      await settle(page);
      const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
      for (const violation of violations) {
        if (violation.impact === 'serious' || violation.impact === 'critical') {
          blocking.push({
            where: `${screen} ${theme} ${width}px`,
            rule: violation.id,
            impact: violation.impact,
            targets: violation.nodes.slice(0, 4).map((node) => node.target.join(' ')),
          });
        } else {
          minor.add(`${violation.id}(${violation.impact ?? 'n/a'})`);
        }
      }
    }
  }
  console.log(
    `[axe] ${screen}: ${blocking.length} serious/critical; other: ${[...minor].join(', ') || 'none'}`,
  );
  return blocking;
}

const heading = (name: string) => async (page: Page) => {
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
};

test.describe('signed out', () => {
  test('sign-in page', async ({ page }) => {
    await page.goto('/login');
    expect(await scanEverywhere(page, 'login', heading('ادخل إلى مذاكرتك'))).toEqual([]);
  });

  test('session-ended page', async ({ page }) => {
    await page.goto('/session-expired');
    expect(await scanEverywhere(page, 'session-ended', heading('انتهت جلستك'))).toEqual([]);
  });

  test('page-not-found', async ({ page }) => {
    await page.goto('/no-such-page');
    expect(await scanEverywhere(page, 'not-found', heading('الصفحة غير موجودة'))).toEqual([]);
  });

  test('sign-in page in English', async ({ page }) => {
    await page.goto('/login');
    await page.evaluate(() => localStorage.setItem('ascend.lang', 'en'));
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    expect(await scanEverywhere(page, 'login-en', heading('Sign in to your studies'))).toEqual([]);
  });
});

test.describe('signed in', () => {
  test.use({ storageState: statePath('student') });

  test('home', async ({ page }) => {
    await page.goto('/');
    const ready = async (p: Page) => {
      await expect(greeting(p, accounts.student.name)).toBeVisible();
      await expect(p.getByRole('heading', { name: 'خطة اليوم' })).toBeVisible();
    };
    expect(await scanEverywhere(page, 'home', ready)).toEqual([]);
  });

  test('settings', async ({ page }) => {
    await page.goto('/settings');
    const ready = async (p: Page) => {
      await expect(p.getByRole('heading', { level: 1, name: 'الإعدادات' })).toBeVisible();
      await expect(p.getByRole('button', { name: 'احفظ الإعدادات' })).toBeVisible();
    };
    expect(await scanEverywhere(page, 'settings', ready)).toEqual([]);
  });

  test('account menu open', async ({ page }) => {
    await page.goto('/');
    const ready = async (p: Page) => {
      await expect(greeting(p, accounts.student.name)).toBeVisible();
      await p.getByRole('button', { name: 'افتح قائمة الحساب' }).click();
      await expect(p.getByRole('menu')).toBeVisible();
    };
    expect(await scanEverywhere(page, 'account-menu', ready)).toEqual([]);
  });
});

test('institute chooser', async ({ page }) => {
  await signIn(page, accounts.teacher.email);
  await heading('اختر المعهد')(page); // sign-in finished before the scan starts reloading
  expect(await scanEverywhere(page, 'institute-chooser', heading('اختر المعهد'))).toEqual([]);
});

test('choosing your own password', async ({ page, browser, baseURL }) => {
  const newcomer = await addNewcomer(browser, baseURL);
  await signIn(page, newcomer.email, newcomer.temporary);
  await heading('اختر كلمة مرور خاصة بك')(page);
  expect(await scanEverywhere(page, 'choose-password', heading('اختر كلمة مرور خاصة بك'))).toEqual([]);
});
