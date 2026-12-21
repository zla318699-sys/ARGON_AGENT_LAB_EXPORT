/**
 * Typed API client generated from the backend's OpenAPI contract (spec 13.2).
 * Cookies carry the session (HttpOnly) and CSRF token; nothing auth-related is kept in JS state.
 */
import createClient, { type Middleware } from 'openapi-fetch';

import { CSRF_HEADER, readCsrfCookie, UNSAFE_METHODS } from './csrf';
import { isAbort, NetworkError, toApiError } from './errors';
import type { paths } from './schema';

export interface ApiOptions {
  baseUrl: string;
  language: () => string;
  fetch?: typeof globalThis.fetch;
  onUnauthorized?: (code: string) => void;
}

/** Looked up on every call, so the page (and tests) can replace window.fetch after start-up. */
const currentFetch: typeof globalThis.fetch = (input, init) => globalThis.fetch(input, init);

export function createApi({ baseUrl, language, fetch = currentFetch, onUnauthorized }: ApiOptions) {
  async function freshCsrfToken(): Promise<string> {
    const response = await fetch(
      new Request(`${baseUrl}/api/v1/auth/csrf`, {
        headers: { 'Accept-Language': language() },
        credentials: 'same-origin',
      }),
    );
    if (!response.ok) throw toApiError(response, await response.json().catch(() => null));
    const body = (await response.json()) as { csrf_token: string };
    return body.csrf_token;
  }

  const headers: Middleware = {
    async onRequest({ request }) {
      request.headers.set('Accept-Language', language());
      if (UNSAFE_METHODS.has(request.method)) {
        request.headers.set(CSRF_HEADER, readCsrfCookie() ?? (await freshCsrfToken()));
      }
      return request;
    },
    async onResponse({ response }) {
      if (response.status === 401 && onUnauthorized) {
        const body: unknown = await response
          .clone()
          .json()
          .catch(() => null);
        onUnauthorized(toApiError(response, body).code);
      }
      return undefined;
    },
  };

  const client = createClient<paths>({ baseUrl, fetch, credentials: 'same-origin' });
  client.use(headers);
  return client;
}

export type Api = ReturnType<typeof createApi>;

interface CallResult<T> {
  data?: T;
  error?: unknown;
  response: Response;
}

/** Resolves to the response data or throws ApiError / NetworkError. */
export async function unwrap<T>(call: Promise<CallResult<T>>): Promise<T> {
  let result: CallResult<T>;
  try {
    result = await call;
  } catch (error) {
    if (isAbort(error)) throw error;
    throw new NetworkError(error);
  }
  if (result.response.ok) return result.data as T;
  throw toApiError(result.response, result.error);
}
