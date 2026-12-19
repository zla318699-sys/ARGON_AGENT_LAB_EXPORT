import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const password = process.env.ASCEND_DEMO_PASSWORD ?? '';

async function expectNoA11yViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.length} node(s)`)).toEqual([]);
}

test.beforeAll(() => {
  if (!password) throw new Error('Set ASCEND_DEMO_PASSWORD to the seeded demo password.');
});

test('the app is installable: manifest, icons and service worker', async ({ page, request }) => {
  const manifest = await (await request.get('/manifest.webmanifest')).json();
  expect(manifest).toMatchObject({ display: 'standalone', lang: 'ar', dir: 'rtl', start_url: '/' });
  for (const icon of manifest.icons) expect((await request.get(icon.src)).ok()).toBe(true);

  await page.goto('/');
  const scope = await page.evaluate(async () => (await navigator.serviceWorker.ready).scope);
  expect(scope).toBe('http://127.0.0.1:4173/');
});

test('a student signs in on the phone and sees today, with no owner tab', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expectNoA11yViolations(page);
  await page.getByRole('button', { name: /طالب/ }).click();
  await page.getByLabel('كلمة المرور').fill(password);
  await page.getByRole('button', { name: 'دخول' }).click();

  await expect(page.getByRole('heading', { name: 'مهام النهارده' })).toBeVisible();
  await expect(page.getByText('Switching').first()).toBeVisible();
  await expect(page.getByRole('link', { name: 'الأعضاء' })).toHaveCount(0);
  await expectNoA11yViolations(page);

  // The session survives a reload and is not readable by page scripts.
  await page.reload();
  await expect(page.getByRole('heading', { name: 'مهام النهارده' })).toBeVisible();
  expect(await page.evaluate(() => document.cookie)).not.toContain('ascend_session');
  expect(await page.evaluate(() => localStorage.length)).toBeLessThanOrEqual(2); // theme and language only
});

test('the owner sees members, and English switches the page to LTR', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /مالك/ }).click();
  await page.getByLabel('كلمة المرور').fill(password);
  await page.getByRole('button', { name: 'دخول' }).click();
  await page.getByRole('link', { name: 'الأعضاء' }).click();
  await expect(page.getByText('student@ascend.demo')).toBeVisible();
  await expect(page.getByText('student@other.demo')).toHaveCount(0);

  await page.getByRole('button', { name: 'English' }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await expect(page.getByRole('heading', { name: 'Platform members' })).toBeVisible();
});

test('a wrong password shows a clear error', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('البريد الإلكتروني').fill('student@ascend.demo');
  await page.getByLabel('كلمة المرور').fill('definitely-wrong');
  await page.getByRole('button', { name: 'دخول' }).click();
  await expect(page.getByRole('alert')).toContainText('البريد أو كلمة المرور مش صح');
});
