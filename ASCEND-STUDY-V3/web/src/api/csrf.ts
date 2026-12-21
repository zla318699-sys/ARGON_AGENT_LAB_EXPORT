/**
 * Double-submit CSRF (spec 14): the server sets a readable cookie and every state-changing request
 * repeats its value in X-CSRF-Token. The token lives in the cookie only, never in web storage.
 */

export const CSRF_COOKIES = ['__Host-ascend_csrf', 'ascend_csrf'] as const;
export const CSRF_HEADER = 'X-CSRF-Token';
export const UNSAFE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function readCsrfCookie(cookies: string = document.cookie): string | null {
  const jar = new Map<string, string>();
  for (const part of cookies.split(';')) {
    const index = part.indexOf('=');
    if (index > 0) jar.set(part.slice(0, index).trim(), part.slice(index + 1).trim());
  }
  for (const name of CSRF_COOKIES) {
    const value = jar.get(name);
    if (value) return decodeURIComponent(value);
  }
  return null;
}
