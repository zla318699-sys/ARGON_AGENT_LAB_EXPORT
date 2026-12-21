import { House, Settings } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { NavLink, Outlet } from 'react-router';

import { cx } from '@/ds';
import { BrandMark } from '@/ds/art/BrandMark';

import { AccountMenu } from './AccountMenu';
import type { ShellContext } from './shell-context';

const NAV = [
  { to: '/', key: 'nav.home', Icon: House, end: true },
  { to: '/settings', key: 'nav.settings', Icon: Settings, end: false },
] as const;

/** Sidebar on large screens, bottom bar on phones (spec 9.9). Glass carries the controls. */
export function AppShell({ session }: ShellContext) {
  const { t } = useTranslation();
  const role = session.role ? t(`roles.${session.role}`) : '';

  return (
    <div className="lg:grid lg:min-h-dvh lg:grid-cols-[17rem_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh flex-col gap-8 border-e border-glass-border px-5 py-7 lg:flex glass-bar rounded-none! border-y-0! border-s-0!">
        <div className="flex items-center gap-3 px-2">
          <BrandMark className="size-10" />
          <span className="text-title font-semibold">{t('app.name')}</span>
        </div>
        <nav aria-label={t('nav.label')} className="flex flex-col gap-1">
          {NAV.map(({ to, key, Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cx(
                  'flex min-h-11 items-center gap-3 rounded-control px-3 text-body transition-micro',
                  isActive
                    ? 'bg-accent-soft font-medium text-ink'
                    : 'text-ink-muted hover:bg-glass hover:text-ink',
                )
              }
            >
              {({ isActive }) => (
                <>
                  <Icon className={cx('size-5', isActive && 'text-accent')} aria-hidden />
                  {t(key)}
                </>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto px-2 text-meta text-ink-muted">
          <p className="font-medium text-ink">
            <bdi>{session.tenant?.name}</bdi>
          </p>
          <p>{role}</p>
        </div>
      </aside>

      <div className="flex min-h-dvh min-w-0 flex-col">
        <header className="flex items-center justify-between gap-4 px-4 pt-4 sm:px-6 lg:px-10 lg:pt-7">
          <div className="flex min-w-0 items-center gap-3">
            <BrandMark className="size-9 shrink-0 lg:hidden" />
            {/* On wide screens the sidebar already names the institute. */}
            <p className="truncate text-meta text-ink-muted lg:hidden">
              <bdi>{session.tenant?.name}</bdi>
            </p>
          </div>
          <AccountMenu session={session} />
        </header>
        <main
          id="main"
          tabIndex={-1}
          className="w-full max-w-6xl flex-1 px-4 pb-32 pt-6 outline-none sm:px-6 lg:px-10 lg:pb-14"
        >
          <Outlet context={{ session } satisfies ShellContext} />
        </main>
      </div>

      <nav
        aria-label={t('nav.label')}
        className="fixed inset-x-3 bottom-3 z-30 flex justify-around rounded-glass px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 glass-bar lg:hidden"
      >
        {NAV.map(({ to, key, Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              cx(
                'flex min-h-12 min-w-20 flex-col items-center justify-center gap-0.5 rounded-control px-3 text-meta transition-micro',
                isActive ? 'text-ink font-medium' : 'text-ink-muted hover:text-ink',
              )
            }
          >
            {({ isActive }) => (
              <>
                <Icon className={cx('size-5', isActive && 'text-accent')} aria-hidden />
                {t(key)}
              </>
            )}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
