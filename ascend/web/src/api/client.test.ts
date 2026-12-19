import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockFetch } from '../test/fetchMock';
import { ApiError, api, readCsrfCookie } from './client';

afterEach(() => vi.unstubAllGlobals());

describe('readCsrfCookie', () => {
  it('finds the token among other cookies', () => {
    expect(readCsrfCookie('a=1; ascend_csrf=abc%3D; b=2')).toBe('abc=');
  });
  it('returns null when absent or when only a similar name exists', () => {
    expect(readCsrfCookie('')).toBeNull();
    expect(readCsrfCookie('ascend_csrf_old=x')).toBeNull();
  });
});

describe('api', () => {
  it('fetches a CSRF token before the first POST and sends it as a header', async () => {
    const calls = mockFetch({
      'GET /api/auth/csrf': () => {
        document.cookie = 'ascend_csrf=tok123; path=/';
        return { status: 200, body: { csrfToken: 'tok123' } };
      },
      'POST /api/auth/login': () => ({ status: 200, body: { user: { id: 'u1' } } }),
    });
    await api.login('a@b.c', 'pw');
    expect(calls.map((c) => c.key)).toEqual(['GET /api/auth/csrf', 'POST /api/auth/login']);
    const headers = new Headers(calls[1].init.headers);
    expect(headers.get('x-csrf-token')).toBe('tok123');
    expect(calls[1].init.credentials).toBe('same-origin');
  });

  it('turns an API error body into an ApiError with its code', async () => {
    document.cookie = 'ascend_csrf=t; path=/';
    mockFetch({ 'POST /api/auth/login': () => ({ status: 401, body: { error: 'invalid_credentials' } }) });
    await expect(api.login('a@b.c', 'bad')).rejects.toMatchObject({ status: 401, code: 'invalid_credentials' });
  });

  it('reports an unreachable server as a network error', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    const err = await api.me().catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.code).toBe('network');
  });

  it('never stores anything in localStorage', async () => {
    document.cookie = 'ascend_csrf=t; path=/';
    mockFetch({ 'POST /api/auth/login': () => ({ status: 200, body: { user: { id: 'u1' } } }) });
    await api.login('a@b.c', 'pw');
    expect(localStorage.length).toBe(0);
  });
});
