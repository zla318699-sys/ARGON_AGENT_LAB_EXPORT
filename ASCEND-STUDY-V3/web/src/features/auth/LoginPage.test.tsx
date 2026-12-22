import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import {
  apiError,
  json,
  renderRoutes,
  restrictedSessionFixture,
  sessionFixture,
  stubApi,
  tenants,
} from '@/test/render';

import { LoginPage } from './LoginPage';

const routes = [
  { path: '/login', Component: LoginPage },
  { path: '/', element: <p>الرئيسية</p> },
  { path: '/select-tenant', element: <p>اختيار المعهد</p> },
  { path: '/change-password', element: <p>كلمة مرور جديدة</p> },
];
const signedOut = { 'GET /api/v1/auth/session': () => apiError(401, 'not_authenticated') };

async function fillAndSubmit(email: string, password: string) {
  const user = userEvent.setup();
  await user.type(await screen.findByLabelText('البريد الإلكتروني'), email);
  await user.type(screen.getByLabelText('كلمة المرور'), password);
  await user.click(screen.getByRole('button', { name: 'سجّل الدخول' }));
}

/** What an administrator hands over; made per run so no password-like literal sits here. */
const TEMPORARY = `temporary-${crypto.randomUUID().slice(0, 8)}`;

describe('login screen', () => {
  it('names each field to fix and sends nothing while the form is invalid', async () => {
    const api = stubApi(signedOut);
    await renderRoutes(routes, '/login');
    await userEvent.click(await screen.findByRole('button', { name: 'سجّل الدخول' }));

    expect(await screen.findByText('اكتب بريدًا إلكترونيًا صحيحًا، مثل name@example.com')).toBeInTheDocument();
    expect(screen.getByText('اكتب كلمة المرور')).toBeInTheDocument();
    expect(screen.getByLabelText('البريد الإلكتروني')).toHaveAttribute('aria-invalid', 'true');
    expect(api.sent('POST', '/api/v1/auth/login')).toHaveLength(0);
  });

  it('shows the reason the server refused the sign-in', async () => {
    stubApi({
      ...signedOut,
      'POST /api/v1/auth/login': () =>
        apiError(401, 'invalid_credentials', 'البريد الإلكتروني أو كلمة المرور غير صحيحة.'),
    });
    await renderRoutes(routes, '/login');
    await fillAndSubmit('student@demo.ascend.invalid', 'wrong password');
    expect(await screen.findByRole('alert')).toHaveTextContent('البريد الإلكتروني أو كلمة المرور غير صحيحة.');
  });

  it('sends a normalised email with the CSRF token and opens the home screen', async () => {
    const api = stubApi({ ...signedOut, 'POST /api/v1/auth/login': () => json(200, sessionFixture()) });
    await renderRoutes(routes, '/login');
    await fillAndSubmit('  Student@Demo.Ascend.Invalid ', 'correct horse battery');

    expect(await screen.findByText('الرئيسية')).toBeInTheDocument();
    const [login] = api.sent('POST', '/api/v1/auth/login');
    expect(await login!.json()).toEqual({
      email: 'student@demo.ascend.invalid',
      password: 'correct horse battery',
    });
    expect(login!.headers.get('x-csrf-token')).toBe('test-csrf');
  });

  it('asks for the institute when the account belongs to several', async () => {
    const both = sessionFixture({
      tenant: null,
      role: null,
      memberships: [
        {
          tenant_id: tenants.first.id,
          tenant_name: tenants.first.name,
          tenant_slug: tenants.first.slug,
          role: 'teacher',
        },
        {
          tenant_id: tenants.second.id,
          tenant_name: tenants.second.name,
          tenant_slug: tenants.second.slug,
          role: 'teacher',
        },
      ],
    });
    stubApi({ ...signedOut, 'POST /api/v1/auth/login': () => json(200, both) });
    await renderRoutes(routes, '/login');
    await fillAndSubmit('teacher@demo.ascend.invalid', 'correct horse battery');
    expect(await screen.findByText('اختيار المعهد')).toBeInTheDocument();
  });

  it('sends an account on an administrator-set password to choose its own first', async () => {
    stubApi({ ...signedOut, 'POST /api/v1/auth/login': () => json(200, restrictedSessionFixture()) });
    await renderRoutes(routes, '/login');
    await fillAndSubmit('newcomer@demo.ascend.invalid', TEMPORARY);
    expect(await screen.findByText('كلمة مرور جديدة')).toBeInTheDocument();
  });
});
