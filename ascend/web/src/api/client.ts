export type Role = 'owner' | 'student' | 'teacher' | 'institution_admin';

export interface User {
  id: string;
  displayName: string;
  email: string;
  role: Role;
  tenant: { slug: string; name: string };
}

export interface Task {
  id: string;
  kind: 'study' | 'recall' | 'review';
  title: string;
  minutes: number;
  dueOn: string;
  done: boolean;
  subject: string | null;
}

export interface Dashboard {
  date: string;
  subjects: { id: string; code: string; title: string }[];
  tasks: Task[];
}

export interface Member {
  id: string;
  displayName: string;
  email: string;
  role: Role;
}

/** A failed call. `code` is the API's error code, or "network" when the server was unreachable. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
  ) {
    super(code);
  }
}

const CSRF_COOKIE = 'ascend_csrf';

/** The session cookie is HttpOnly and never reaches JavaScript; only the CSRF token is readable. */
export function readCsrfCookie(cookie: string = document.cookie): string | null {
  for (const part of cookie.split(';')) {
    const [name, ...rest] = part.trim().split('=');
    if (name === CSRF_COOKIE) return decodeURIComponent(rest.join('='));
  }
  return null;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const method = (init.method ?? 'GET').toUpperCase();
  const headers = new Headers(init.headers);
  if (method !== 'GET') {
    let token = readCsrfCookie();
    if (!token) {
      await request<{ csrfToken: string }>('/api/auth/csrf');
      token = readCsrfCookie();
    }
    if (token) headers.set('x-csrf-token', token);
  }
  if (init.body) headers.set('content-type', 'application/json');

  let res: Response;
  try {
    res = await fetch(path, { ...init, method, headers, credentials: 'same-origin' });
  } catch {
    throw new ApiError(0, 'network');
  }
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, typeof data.error === 'string' ? data.error : 'generic');
  return data as T;
}

export const api = {
  me: () => request<{ user: User }>('/api/auth/me').then((r) => r.user),
  login: (email: string, password: string) =>
    request<{ user: User }>('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }).then(
      (r) => r.user,
    ),
  logout: () => request<void>('/api/auth/logout', { method: 'POST' }),
  dashboard: () => request<Dashboard>('/api/me/dashboard'),
  members: () => request<{ members: Member[] }>('/api/owner/members').then((r) => r.members),
};
