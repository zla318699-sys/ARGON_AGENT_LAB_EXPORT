/**
 * Server state through TanStack Query. The session itself lives in an HttpOnly cookie; the
 * browser only ever holds the non-secret session description returned by /auth/session.
 */
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';

import { unwrap } from './client';
import { ApiError, NetworkError } from './errors';
import { api } from './instance';
import { useSessionEnd } from './session-end';
import type { components } from './schema';

export type Session = components['schemas']['SessionOut'];
export type PersonalSettings = components['schemas']['PersonalSettings'];
export type Role = Session['memberships'][number]['role'];

export const keys = {
  session: ['session'] as const,
  meta: ['meta'] as const,
  settings: (tenantId: string | undefined) => ['settings', tenantId] as const,
};

export function retryNetworkOnly(failures: number, error: unknown): boolean {
  return error instanceof NetworkError && failures < 2;
}

export function useSession() {
  return useQuery({
    queryKey: keys.session,
    queryFn: async (): Promise<Session | null> => {
      try {
        return await unwrap(api.GET('/api/v1/auth/session'));
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) return null;
        throw error;
      }
    },
    staleTime: 60_000,
    retry: retryNetworkOnly,
  });
}

export function useMeta() {
  return useQuery({
    queryKey: keys.meta,
    queryFn: () => unwrap(api.GET('/api/v1/meta')),
    staleTime: 5 * 60_000,
    retry: retryNetworkOnly,
  });
}

/** Everything cached belongs to one session and one tenant: drop it all when either changes. */
export function resetFor(client: QueryClient, session: Session | null) {
  client.removeQueries({ predicate: (query) => query.queryKey[0] !== 'session' });
  client.setQueryData(keys.session, session);
  if (session) useSessionEnd.getState().reset();
}

export function useLogin() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: { email: string; password: string }) =>
      unwrap(api.POST('/api/v1/auth/login', { body })),
    onSuccess: (session) => resetFor(client, session),
  });
}

export function useSelectTenant() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (tenantId: string) =>
      unwrap(api.POST('/api/v1/auth/tenant', { body: { tenant_id: tenantId } })),
    onSuccess: (session) => resetFor(client, session),
  });
}

export function useLogout() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => unwrap(api.POST('/api/v1/auth/logout')),
    onSettled: () => resetFor(client, null),
  });
}

export function useSettings(tenantId: string | undefined) {
  return useQuery({
    queryKey: keys.settings(tenantId),
    queryFn: () => unwrap(api.GET('/api/v1/me/settings')),
    enabled: Boolean(tenantId),
    staleTime: 5 * 60_000,
    retry: retryNetworkOnly,
  });
}

export function useSaveSettings(tenantId: string | undefined) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: PersonalSettings) => unwrap(api.PUT('/api/v1/me/settings', { body })),
    onSuccess: (saved) => client.setQueryData(keys.settings(tenantId), saved),
  });
}

export function useUpdateProfile() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (display_name: string) => unwrap(api.PATCH('/api/v1/me/profile', { body: { display_name } })),
    onSuccess: () => client.invalidateQueries({ queryKey: keys.session }),
  });
}

/**
 * Replaces a password an administrator set. The server ends every session of the account and opens a
 * new one here (with the institute already chosen when there is only one), so read that back and
 * start the cache over for it.
 */
export function useReplaceTemporaryPassword() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (body: { current_password: string; new_password: string }) => {
      await unwrap(api.POST('/api/v1/auth/password', { body }));
      return unwrap(api.GET('/api/v1/auth/session'));
    },
    onSuccess: (session) => resetFor(client, session),
  });
}

export function useChangePassword() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: { current_password: string; new_password: string }) =>
      unwrap(api.POST('/api/v1/auth/password', { body })),
    onSuccess: () => client.invalidateQueries({ queryKey: keys.session }),
  });
}
