import { vi } from 'vitest';

type Handler = (init: RequestInit) => { status: number; body?: unknown };

/** Routes fetch calls by "METHOD path". Unknown routes answer 404. */
export function mockFetch(routes: Record<string, Handler>) {
  const calls: { key: string; init: RequestInit }[] = [];
  const fn = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const key = `${(init.method ?? 'GET').toUpperCase()} ${String(input)}`;
    calls.push({ key, init });
    const handler = routes[key];
    const { status, body } = handler ? handler(init) : { status: 404, body: { error: 'not_found' } };
    return new Response(status === 204 ? null : JSON.stringify(body ?? {}), { status });
  });
  vi.stubGlobal('fetch', fn);
  return calls;
}

export const student = {
  id: 'u1',
  displayName: 'طالب تجريبي',
  email: 'student@ascend.demo',
  role: 'student' as const,
  tenant: { slug: 'ascend-demo', name: 'ASCEND التجريبي' },
};

export const owner = {
  ...student,
  id: 'u0',
  displayName: 'مالك المنصة',
  email: 'owner@ascend.demo',
  role: 'owner' as const,
};
