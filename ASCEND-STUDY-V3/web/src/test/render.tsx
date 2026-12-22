/** Renders real routes with the real API client, answering requests from a table of handlers. */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router';
import { vi } from 'vitest';

import type { Session } from '@/api/queries';
import { useUiStore } from '@/app/ui-store';
import { createI18n } from '@/i18n';

export type Handler = (request: Request) => Response | Promise<Response>;

export const json = (status: number, body: unknown) =>
  new Response(status === 204 ? null : JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

export const apiError = (status: number, code: string, message = '', details: Record<string, unknown> = {}) =>
  json(status, { error: { code, message, details } });

/** Every request is recorded; anything without a handler gets a 404 so tests fail loudly. */
export function stubApi(handlers: Record<string, Handler>) {
  const requests: Request[] = [];
  const table: Record<string, Handler> = {
    'GET /api/v1/auth/csrf': () => json(200, { csrf_token: 'test-csrf' }),
    ...handlers,
  };
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: Request | string | URL, init?: RequestInit) => {
      const request = input instanceof Request ? input : new Request(input, init);
      requests.push(request.clone());
      const handler = table[`${request.method} ${new URL(request.url).pathname}`];
      return handler ? handler(request) : apiError(404, 'not_found');
    }),
  );
  return {
    requests,
    sent: (method: string, path: string) =>
      requests.filter((r) => r.method === method && new URL(r.url).pathname === path),
  };
}

/** Renders one component with the real translations, for components that need no router or API. */
export async function renderWithI18n(ui: ReactElement, language: 'ar' | 'en' = 'ar') {
  const i18n = await createI18n(language, () => 'latn', true);
  return { ...render(<I18nextProvider i18n={i18n}>{ui}</I18nextProvider>), i18n };
}

export async function renderRoutes(routes: RouteObject[], path: string) {
  const i18n = await createI18n(useUiStore.getState().language, () => useUiStore.getState().numerals, true);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const view = render(
    <I18nextProvider i18n={i18n}>
      <QueryClientProvider client={client}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </I18nextProvider>,
  );
  return { ...view, router, client };
}

const DEMO_TENANT = {
  id: '5b0f6c1e-1d1c-4c3b-9a1e-000000000001',
  name: 'معهد أسند التجريبي',
  slug: 'ascend-demo',
};
const SECOND_TENANT = {
  id: '5b0f6c1e-1d1c-4c3b-9a1e-000000000002',
  name: 'أكاديمية المسار التجريبية',
  slug: 'ascend-demo-2',
};

export const tenants = { first: DEMO_TENANT, second: SECOND_TENANT };

/** A session still on the password an administrator chose: no tenant, no role, nothing allowed yet. */
export function restrictedSessionFixture(): Session {
  return sessionFixture({ tenant: null, role: null, permissions: [], password_change_required: true });
}

export function sessionFixture(overrides: Partial<Session> = {}): Session {
  return {
    user: {
      id: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
      email: 'student@demo.ascend.invalid',
      display_name: 'طالب تجريبي',
      locale: 'ar',
    },
    tenant: DEMO_TENANT,
    role: 'student',
    permissions: ['settings:self'],
    memberships: [
      {
        tenant_id: DEMO_TENANT.id,
        tenant_name: DEMO_TENANT.name,
        tenant_slug: DEMO_TENANT.slug,
        role: 'student',
      },
    ],
    idle_expires_at: '2027-01-01T00:00:00Z',
    absolute_expires_at: '2027-01-20T00:00:00Z',
    password_change_required: false,
    ...overrides,
  };
}
