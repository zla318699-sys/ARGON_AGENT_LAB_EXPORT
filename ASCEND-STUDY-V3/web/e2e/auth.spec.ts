/** Sign-in, sessions and sign-out against the real API (spec 14, 19, 28). Runs on a phone and on a desktop. */
import { randomUUID } from 'node:crypto';

import { expect, test } from '@playwright/test';

import {
  accounts,
  addNewcomer,
  callApi,
  greeting,
  PASSWORD,
  SECOND_TENANT,
  sessionCookie,
  signIn,
} from './support';

test('signs in, opens in Arabic right to left, and stays signed in after a reload and in a new tab', async ({
  page,
  context,
}) => {
  await signIn(page, accounts.student.email);
  await expect(greeting(page, accounts.student.name)).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');

  await page.reload();
  await expect(greeting(page, accounts.student.name)).toBeVisible();

  const tab = await context.newPage();
  await tab.goto('/');
  await expect(greeting(tab, accounts.student.name)).toBeVisible();
});

test('keeps the session in an HttpOnly cookie and only theme and language in web storage', async ({
  page,
  context,
}) => {
  await signIn(page, accounts.student.email);
  await expect(greeting(page, accounts.student.name)).toBeVisible();

  const session = await sessionCookie(context);
  expect(session).toMatchObject({ httpOnly: true, secure: true, sameSite: 'Lax', path: '/' });
  expect(session?.domain.startsWith('.')).toBe(false); // host-only (__Host- prefix)
  const csrf = (await context.cookies()).find((cookie) => cookie.name === '__Host-ascend_csrf');
  expect(csrf).toMatchObject({ httpOnly: false, secure: true, sameSite: 'Strict', path: '/' });

  const storage = await page.evaluate(() => ({
    local: Object.keys(localStorage),
    session: Object.keys(sessionStorage),
    values: Object.values(localStorage).join(' '),
    scriptCookies: document.cookie,
  }));
  expect(storage.local.filter((key) => !['ascend.theme', 'ascend.lang'].includes(key))).toEqual([]);
  expect(storage.session).toEqual([]);
  expect(storage.values).not.toContain(session?.value);
  expect(storage.scriptCookies).not.toContain('ascend_session');
});

test('refuses a wrong password without saying which part was wrong, and creates no session', async ({
  page,
  context,
}) => {
  await signIn(page, accounts.student.email, 'not-the-right-password');
  await expect(page.getByRole('alert')).toContainText('البريد الإلكتروني أو كلمة المرور غير صحيحة');
  expect(await sessionCookie(context)).toBeUndefined();
});

test('a teacher who works in two institutes chooses one, then studies there', async ({ page }) => {
  await signIn(page, accounts.teacher.email);
  await expect(page.getByRole('heading', { name: 'اختر المعهد' })).toBeVisible();
  await page.getByRole('button', { name: new RegExp(SECOND_TENANT) }).click();

  await expect(greeting(page, accounts.teacher.name)).toBeVisible();
  await expect(page.getByText(new RegExp(`معلّم في .${SECOND_TENANT}`))).toBeVisible();
});

test('signing out ends the session on the server, not only in this browser', async ({
  page,
  context,
  request,
}) => {
  await signIn(page, accounts.admin.email);
  await expect(greeting(page, accounts.admin.name)).toBeVisible();
  const before = await sessionCookie(context);
  expect(before).toBeDefined();

  await page.getByRole('button', { name: 'افتح قائمة الحساب' }).click();
  await page.getByRole('menuitem', { name: 'سجّل الخروج' }).click();
  await expect(page.getByRole('heading', { name: 'ادخل إلى مذاكرتك' })).toBeVisible();
  expect(await sessionCookie(context)).toBeUndefined();

  // Send the old token again, as a thief who copied it would: the server must refuse it.
  const replay = await request.get('/api/v1/auth/session', {
    headers: { cookie: `__Host-ascend_session=${before?.value ?? ''}` },
  });
  expect(replay.status()).toBe(401);
  expect((await replay.json()).error.code).toBe('session_expired');
});

test('a password change on another device ends the session on this one', async ({
  page,
  browser,
  baseURL,
}) => {
  await signIn(page, accounts.owner2.email);
  await expect(greeting(page, accounts.owner2.name)).toBeVisible();
  await page.goto('/settings');
  const save = page.getByRole('button', { name: 'احفظ الإعدادات' });
  await expect(save).toBeVisible();

  const elsewhere = await browser.newContext({ baseURL });
  try {
    const other = await elsewhere.newPage();
    await signIn(other, accounts.owner2.email);
    await expect(greeting(other, accounts.owner2.name)).toBeVisible();
    await other.goto('/settings');

    const changePassword = async (from: string, to: string) => {
      await other.getByLabel('كلمة المرور الحالية', { exact: true }).fill(from);
      await other.getByLabel('كلمة المرور الجديدة', { exact: true }).fill(to);
      await other.getByRole('button', { name: 'غيّر كلمة المرور' }).click();
      await expect(
        other.getByText('تغيّرت كلمة المرور، وأُغلقت جلساتك على الأجهزة الأخرى.').last(),
      ).toBeVisible();
    };
    const temporary = `e2e-${randomUUID()}`;
    await changePassword(PASSWORD, temporary);

    // Back on the first device, the next action finds its session ended and says so.
    await save.click();
    await expect(page.getByRole('heading', { name: 'انتهت جلستك' })).toBeVisible();
    await expect(page).toHaveURL(/\/session-expired$/);
    expect(await sessionCookie(page.context())).toBeUndefined();

    // The device that changed it kept a fresh session; restore the shared demo password with it.
    await changePassword(temporary, PASSWORD);
  } finally {
    await elsewhere.close();
  }
});

test('someone added with a temporary password chooses their own before anything else opens', async ({
  page,
  browser,
  baseURL,
}) => {
  const newcomer = await addNewcomer(browser, baseURL);
  await signIn(page, newcomer.email, newcomer.temporary);
  await expect(page.getByRole('heading', { name: 'اختر كلمة مرور خاصة بك' })).toBeVisible();
  await expect(page).toHaveURL(/\/change-password$/);

  // Until the password changes, the app keeps sending them back and the API answers nothing else.
  await page.goto('/settings');
  await expect(page).toHaveURL(/\/change-password$/);
  const settings = await callApi(page, 'GET', '/api/v1/me/settings');
  expect(settings.status).toBe(403);
  expect(JSON.parse(settings.body).error.code).toBe('password_change_required');

  const own = `own-${randomUUID()}`;
  await page.getByLabel('كلمة المرور المؤقتة', { exact: true }).fill(newcomer.temporary);
  await page.getByLabel('كلمة المرور الجديدة', { exact: true }).fill(own);
  await page.getByRole('button', { name: 'احفظ كلمة المرور الجديدة' }).click();
  await expect(greeting(page, newcomer.name)).toBeVisible();

  // The administrator's password no longer opens the account; theirs does, straight into the app.
  await page.getByRole('button', { name: 'افتح قائمة الحساب' }).click();
  await page.getByRole('menuitem', { name: 'سجّل الخروج' }).click();
  await signIn(page, newcomer.email, newcomer.temporary);
  await expect(page.getByRole('alert')).toContainText('البريد الإلكتروني أو كلمة المرور غير صحيحة');
  await signIn(page, newcomer.email, own);
  await expect(greeting(page, newcomer.name)).toBeVisible();
});
