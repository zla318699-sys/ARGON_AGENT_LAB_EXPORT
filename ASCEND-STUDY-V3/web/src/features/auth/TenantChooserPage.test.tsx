import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { apiError, json, renderRoutes, sessionFixture, stubApi, tenants } from '@/test/render';

import { TenantChooserPage } from './TenantChooserPage';

const routes = [
  { path: '/select-tenant', Component: TenantChooserPage },
  { path: '/', element: <p>الرئيسية</p> },
  { path: '/login', element: <p>شاشة الدخول</p> },
];

const teacherOfTwo = sessionFixture({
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
      role: 'owner',
    },
  ],
});

describe('institute chooser', () => {
  it('lists each institute with the role held there', async () => {
    stubApi({ 'GET /api/v1/auth/session': () => json(200, teacherOfTwo) });
    await renderRoutes(routes, '/select-tenant');
    const second = await screen.findByRole('button', { name: `ادخل ${tenants.second.name}` });
    expect(second).toHaveTextContent('المالك');
    expect(screen.getByRole('button', { name: `ادخل ${tenants.first.name}` })).toHaveTextContent('معلّم');
  });

  it('enters the chosen institute and opens its home screen', async () => {
    const api = stubApi({
      'GET /api/v1/auth/session': () => json(200, teacherOfTwo),
      'POST /api/v1/auth/tenant': () => json(200, sessionFixture({ tenant: tenants.second, role: 'owner' })),
    });
    await renderRoutes(routes, '/select-tenant');
    await userEvent.click(await screen.findByRole('button', { name: `ادخل ${tenants.second.name}` }));

    expect(await screen.findByText('الرئيسية')).toBeInTheDocument();
    const [select] = api.sent('POST', '/api/v1/auth/tenant');
    expect(await select!.json()).toEqual({ tenant_id: tenants.second.id });
  });

  it('sends a signed-out visitor to the login screen', async () => {
    stubApi({ 'GET /api/v1/auth/session': () => apiError(401, 'not_authenticated') });
    await renderRoutes(routes, '/select-tenant');
    expect(await screen.findByText('شاشة الدخول')).toBeInTheDocument();
  });
});
