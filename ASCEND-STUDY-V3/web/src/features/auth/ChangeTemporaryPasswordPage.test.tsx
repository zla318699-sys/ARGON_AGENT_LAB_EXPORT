import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { RequireTenant } from '@/app/gates';
import {
  apiError,
  json,
  renderRoutes,
  restrictedSessionFixture,
  sessionFixture,
  stubApi,
} from '@/test/render';

import { ChangeTemporaryPasswordPage } from './ChangeTemporaryPasswordPage';

const routes = [
  { path: '/change-password', Component: ChangeTemporaryPasswordPage },
  { path: '/', element: <p>الرئيسية</p> },
  { path: '/select-tenant', element: <p>اختيار المعهد</p> },
  { path: '/login', element: <p>تسجيل الدخول</p> },
];

/** The session the server reports: restricted until the password changes, then the full one. */
function sessions(after = sessionFixture()) {
  let changed = false;
  return {
    'GET /api/v1/auth/session': () => json(200, changed ? after : restrictedSessionFixture()),
    'POST /api/v1/auth/password': () => {
      changed = true;
      return json(204, null);
    },
  };
}

async function choose(temporary: string, next: string) {
  const user = userEvent.setup();
  await user.type(await screen.findByLabelText('كلمة المرور المؤقتة'), temporary);
  await user.type(screen.getByLabelText('كلمة المرور الجديدة'), next);
  await user.click(screen.getByRole('button', { name: 'احفظ كلمة المرور الجديدة' }));
}

/** What an administrator hands over; made per run so no password-like literal sits here. */
const TEMPORARY = `temporary-${crypto.randomUUID().slice(0, 8)}`;

describe('choosing your own password', () => {
  it('replaces the temporary password and opens the institute', async () => {
    const api = stubApi(sessions());
    await renderRoutes(routes, '/change-password');
    await choose(TEMPORARY, 'my-own-new-passphrase');

    expect(await screen.findByText('الرئيسية')).toBeInTheDocument();
    const [sent] = api.sent('POST', '/api/v1/auth/password');
    expect(await sent!.json()).toEqual({
      current_password: TEMPORARY,
      new_password: 'my-own-new-passphrase',
    });
  });

  it('asks for the institute when the account belongs to several', async () => {
    stubApi(sessions(sessionFixture({ tenant: null, role: null })));
    await renderRoutes(routes, '/change-password');
    await choose(TEMPORARY, 'my-own-new-passphrase');
    expect(await screen.findByText('اختيار المعهد')).toBeInTheDocument();
  });

  it('checks the new password before sending anything', async () => {
    const api = stubApi(sessions());
    await renderRoutes(routes, '/change-password');
    await choose(TEMPORARY, 'short');
    expect(await screen.findByText('اجعل كلمة المرور الجديدة 12 حرفًا على الأقل.')).toBeInTheDocument();

    await userEvent.clear(screen.getByLabelText('كلمة المرور الجديدة'));
    await userEvent.type(screen.getByLabelText('كلمة المرور الجديدة'), TEMPORARY);
    await userEvent.click(screen.getByRole('button', { name: 'احفظ كلمة المرور الجديدة' }));
    expect(await screen.findByText('اختر كلمة مرور غير المؤقتة.')).toBeInTheDocument();
    expect(api.sent('POST', '/api/v1/auth/password')).toHaveLength(0);
  });

  it('says so next to the field when the temporary password is wrong', async () => {
    stubApi({
      'GET /api/v1/auth/session': () => json(200, restrictedSessionFixture()),
      'POST /api/v1/auth/password': () =>
        apiError(400, 'invalid_credentials', 'البريد الإلكتروني أو كلمة المرور غير صحيحة.'),
    });
    await renderRoutes(routes, '/change-password');
    await choose('not-the-temporary', 'my-own-new-passphrase');
    expect(await screen.findByText('كلمة المرور المؤقتة غير صحيحة.')).toBeInTheDocument();
    expect(screen.getByLabelText('كلمة المرور المؤقتة')).toHaveAttribute('aria-invalid', 'true');
  });

  it('lets the person sign out instead', async () => {
    const api = stubApi({
      'GET /api/v1/auth/session': () => json(200, restrictedSessionFixture()),
      'POST /api/v1/auth/logout': () => json(204, null),
    });
    await renderRoutes(routes, '/change-password');
    await userEvent.click(await screen.findByRole('button', { name: 'سجّل الخروج' }));
    expect(await screen.findByText('تسجيل الدخول')).toBeInTheDocument();
    expect(api.sent('POST', '/api/v1/auth/logout')).toHaveLength(1);
  });

  it('sends a session that needs no change home', async () => {
    stubApi({ 'GET /api/v1/auth/session': () => json(200, sessionFixture()) });
    await renderRoutes(routes, '/change-password');
    expect(await screen.findByText('الرئيسية')).toBeInTheDocument();
  });
});

describe('the app gate', () => {
  it('keeps a restricted session out of the app until the password changes', async () => {
    stubApi({ 'GET /api/v1/auth/session': () => json(200, restrictedSessionFixture()) });
    await renderRoutes(
      [
        { Component: RequireTenant, children: [{ path: '/', element: <p>الرئيسية</p> }] },
        { path: '/change-password', element: <p>كلمة مرور جديدة</p> },
      ],
      '/',
    );
    expect(await screen.findByText('كلمة مرور جديدة')).toBeInTheDocument();
    expect(screen.queryByText('الرئيسية')).not.toBeInTheDocument();
  });
});
