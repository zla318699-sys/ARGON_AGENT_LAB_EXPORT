import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { apiError, json, renderRoutes, sessionFixture, stubApi } from '@/test/render';

import { routes } from './router';

const signedIn = () => json(200, sessionFixture());

describe('when a session ends while the app is open', () => {
  it('shows the session-ended page when the server says the session ended', async () => {
    stubApi({
      'GET /api/v1/auth/session': signedIn,
      'GET /api/v1/me/settings': () => apiError(401, 'session_expired'),
    });
    await renderRoutes(routes, '/settings');

    expect(await screen.findByRole('heading', { name: 'انتهت جلستك' })).toBeInTheDocument();
  });

  it('returns to sign-in and drops cached account data when the session is gone', async () => {
    stubApi({
      'GET /api/v1/auth/session': signedIn,
      'GET /api/v1/me/settings': () => apiError(401, 'not_authenticated'),
    });
    const { client, router } = await renderRoutes(routes, '/settings');

    expect(await screen.findByRole('heading', { name: 'ادخل إلى مذاكرتك' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
    const cached = client
      .getQueryCache()
      .findAll({ predicate: (query) => query.queryKey[0] !== 'session' && query.state.data !== undefined });
    expect(cached).toEqual([]);
    expect(client.getQueryData(['session'])).toBeNull();
  });

  it('keeps a person on the sign-in page when their old session cookie has ended', async () => {
    stubApi({ 'GET /api/v1/auth/session': () => apiError(401, 'session_expired') });
    const { router } = await renderRoutes(routes, '/login');

    expect(await screen.findByRole('heading', { name: 'ادخل إلى مذاكرتك' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
  });
});
