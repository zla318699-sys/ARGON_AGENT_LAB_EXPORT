import type { Session } from '@/api/queries';

/**
 * Where a signed-in session belongs next. A password an administrator chose comes first (the API
 * allows nothing else until it changes), then choosing an institute, then the app.
 */
export function landingPath(session: Session): '/change-password' | '/select-tenant' | '/' {
  if (session.password_change_required) return '/change-password';
  return session.tenant ? '/' : '/select-tenant';
}
