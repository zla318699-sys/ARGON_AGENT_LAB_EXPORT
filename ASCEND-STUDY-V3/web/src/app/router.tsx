import { createBrowserRouter } from 'react-router';

import { RequireTenant } from './gates';
import { RootLayout } from './RootLayout';
import { RouteError } from './RouteError';

/** Screens load on demand (spec 16: route-based code splitting). */
export const routes = [
  {
    path: '/',
    Component: RootLayout,
    ErrorBoundary: RouteError,
    children: [
      { path: 'login', lazy: () => import('@/features/auth/LoginPage') },
      { path: 'select-tenant', lazy: () => import('@/features/auth/TenantChooserPage') },
      { path: 'change-password', lazy: () => import('@/features/auth/ChangeTemporaryPasswordPage') },
      { path: 'session-expired', lazy: () => import('@/features/auth/SessionExpiredPage') },
      {
        Component: RequireTenant,
        children: [
          { index: true, lazy: () => import('@/features/home/HomePage') },
          { path: 'settings', lazy: () => import('@/features/settings/SettingsPage') },
          { path: 'denied', lazy: () => import('@/features/system/AccessDeniedPage') },
        ],
      },
      { path: '*', lazy: () => import('@/features/system/NotFoundPage') },
    ],
  },
];

export function createRouter() {
  return createBrowserRouter(routes);
}
