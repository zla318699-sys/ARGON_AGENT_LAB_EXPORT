import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createApi, unwrap } from './client';
import { readCsrfCookie } from './csrf';
import { ApiError, NetworkError } from './errors';

type Handler = (request: Request) => Response | Promise<Response>;

function fakeFetch(handler: Handler) {
  const requests: Request[] = [];
  const fetch = vi.fn(async (input: Request | string | URL, init?: RequestInit) => {
    const request = input instanceof Request ? input : new Request(input, init);
    requests.push(request.clone());
    return handler(request);
  });
  return { fetch: fetch as unknown as typeof globalThis.fetch, requests };
}

const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });

function clearCookies() {
  for (const name of ['__Host-ascend_csrf', 'ascend_csrf'])
    document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`;
}

describe('API client', () => {
  beforeEach(clearCookies);
  afterEach(() => {
    clearCookies();
    localStorage.clear();
  });

  it('sends the interface language and no CSRF header on reads', async () => {
    const { fetch, requests } = fakeFetch(() =>
      json(200, { api_version: '3', server_time: 'x', demo_content_notice: 'n' }),
    );
    const api = createApi({ fetch, baseUrl: 'http://localhost', language: () => 'en' });
    await unwrap(api.GET('/api/v1/meta'));
    expect(requests[0]!.headers.get('accept-language')).toBe('en');
    expect(requests[0]!.headers.has('x-csrf-token')).toBe(false);
  });

  it('sends the CSRF cookie value as a header on writes', async () => {
    document.cookie = 'ascend_csrf=tok-from-cookie; path=/';
    const { fetch, requests } = fakeFetch(() => new Response(null, { status: 204 }));
    const api = createApi({ fetch, baseUrl: 'http://localhost', language: () => 'ar' });
    await unwrap(api.POST('/api/v1/auth/logout'));
    expect(requests).toHaveLength(1);
    expect(requests[0]!.headers.get('x-csrf-token')).toBe('tok-from-cookie');
    expect(requests[0]!.headers.get('accept-language')).toBe('ar');
  });

  it('asks the server for a CSRF token first when the cookie is missing', async () => {
    const { fetch, requests } = fakeFetch((request) =>
      request.url.endsWith('/api/v1/auth/csrf')
        ? json(200, { csrf_token: 'fresh-token' })
        : new Response(null, { status: 204 }),
    );
    const api = createApi({ fetch, baseUrl: 'http://localhost', language: () => 'ar' });
    await unwrap(api.POST('/api/v1/auth/logout'));
    expect(requests.map((r) => `${r.method} ${new URL(r.url).pathname}`)).toEqual([
      'GET /api/v1/auth/csrf',
      'POST /api/v1/auth/logout',
    ]);
    expect(requests[1]!.headers.get('x-csrf-token')).toBe('fresh-token');
  });

  it('turns the unified error body into an ApiError and reports 401s', async () => {
    const unauthorized = vi.fn();
    const { fetch } = fakeFetch(() =>
      json(401, { error: { code: 'session_expired', message: 'انتهت الجلسة', details: {} } }),
    );
    const api = createApi({
      fetch,
      baseUrl: 'http://localhost',
      language: () => 'ar',
      onUnauthorized: unauthorized,
    });
    const failure = await unwrap(api.GET('/api/v1/auth/session')).catch((e: unknown) => e);
    expect(failure).toBeInstanceOf(ApiError);
    expect(failure).toMatchObject({ status: 401, code: 'session_expired', message: 'انتهت الجلسة' });
    expect(unauthorized).toHaveBeenCalledWith('session_expired');
  });

  it('keeps Retry-After on rate-limit errors', async () => {
    document.cookie = 'ascend_csrf=t; path=/';
    const { fetch } = fakeFetch(() =>
      json(
        429,
        { error: { code: 'rate_limited', message: 'wait', details: { retry_after: 42 } } },
        { 'retry-after': '42' },
      ),
    );
    const api = createApi({ fetch, baseUrl: 'http://localhost', language: () => 'en' });
    const failure = await unwrap(
      api.POST('/api/v1/auth/login', { body: { email: 'a@b.c', password: 'x' } }),
    ).catch((e: unknown) => e);
    expect(failure).toMatchObject({ status: 429, code: 'rate_limited', retryAfter: 42 });
  });

  it('reports a failed connection as a NetworkError', async () => {
    const fetch = vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    }) as unknown as typeof globalThis.fetch;
    const api = createApi({ fetch, baseUrl: 'http://localhost', language: () => 'ar' });
    await expect(unwrap(api.GET('/api/v1/meta'))).rejects.toBeInstanceOf(NetworkError);
  });

  it('never stores anything in web storage', async () => {
    const { fetch } = fakeFetch((request) =>
      request.url.endsWith('/csrf') ? json(200, { csrf_token: 'x' }) : new Response(null, { status: 204 }),
    );
    const api = createApi({ fetch, baseUrl: 'http://localhost', language: () => 'ar' });
    await unwrap(api.POST('/api/v1/auth/logout'));
    expect(localStorage.length).toBe(0);
  });
});

describe('readCsrfCookie', () => {
  it('prefers the __Host- cookie and decodes it', () => {
    expect(readCsrfCookie('a=1; __Host-ascend_csrf=abc%3D; ascend_csrf=zzz')).toBe('abc=');
    expect(readCsrfCookie('ascend_csrf=zzz')).toBe('zzz');
    expect(readCsrfCookie('other=1')).toBeNull();
  });
});
