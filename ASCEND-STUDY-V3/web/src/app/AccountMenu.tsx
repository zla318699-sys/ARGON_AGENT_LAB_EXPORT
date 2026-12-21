import { ChevronDown, LogOut, Repeat } from 'lucide-react';
import { DropdownMenu } from 'radix-ui';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';

import { useLogout, type Session } from '@/api/queries';
import { cx } from '@/ds';

import { useUiStore, type Language, type Theme } from './ui-store';

const item = cx(
  'flex min-h-11 cursor-pointer items-center gap-3 rounded-[10px] px-3 text-body text-ink outline-none',
  'data-[highlighted]:bg-glass-strong data-[disabled]:opacity-50',
);

export function AccountMenu({ session }: { session: Session }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const logout = useLogout();
  const { theme, language, setTheme, setLanguage } = useUiStore();
  const initial = Array.from(session.user.display_name.trim())[0] ?? '·';

  return (
    // Not modal: a menu of account actions is not a dialog. A modal menu hides the rest of the page
    // with aria-hidden while it stays focusable (axe aria-hidden-focus). Escape, an outside click and
    // Tab still close it.
    <DropdownMenu.Root dir={language === 'ar' ? 'rtl' : 'ltr'} modal={false}>
      <DropdownMenu.Trigger
        aria-label={t('nav.openAccountMenu')}
        className="flex min-h-11 items-center gap-2 rounded-full border border-glass-border bg-glass ps-1 pe-3 transition-micro hover:bg-glass-strong"
      >
        <span
          aria-hidden
          className="flex size-9 items-center justify-center rounded-full bg-accent-soft font-semibold text-ink"
        >
          {initial}
        </span>
        <span className="hidden max-w-40 truncate text-meta text-ink sm:inline">
          <bdi>{session.user.display_name}</bdi>
        </span>
        <ChevronDown className="size-4 text-ink-muted" aria-hidden />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={8}
          className="z-50 w-72 rounded-control border border-glass-border bg-glass-solid p-2 text-ink shadow-xl"
        >
          <div className="px-3 pb-2 pt-1">
            <p className="font-medium">
              <bdi>{session.user.display_name}</bdi>
            </p>
            <p dir="ltr" className="truncate text-meta text-ink-muted rtl:text-end">
              {session.user.email}
            </p>
          </div>
          <DropdownMenu.Separator className="my-1 h-px bg-glass-border" />
          {session.memberships.length > 1 ? (
            <DropdownMenu.Item className={item} onSelect={() => navigate('/select-tenant')}>
              <Repeat className="size-4 text-ink-muted" aria-hidden />
              {t('nav.switchTenant')}
            </DropdownMenu.Item>
          ) : null}
          <DropdownMenu.Label className="px-3 pt-2 text-meta text-ink-muted">
            {t('nav.theme')}
          </DropdownMenu.Label>
          <DropdownMenu.RadioGroup value={theme} onValueChange={(v) => setTheme(v as Theme)}>
            <DropdownMenu.RadioItem value="dark" className={item}>
              <span className="flex size-4 items-center justify-center" aria-hidden>
                <DropdownMenu.ItemIndicator className="size-2 rounded-full bg-accent" />
              </span>
              {t('settings.themeDark')}
            </DropdownMenu.RadioItem>
            <DropdownMenu.RadioItem value="light" className={item}>
              <span className="flex size-4 items-center justify-center" aria-hidden>
                <DropdownMenu.ItemIndicator className="size-2 rounded-full bg-accent" />
              </span>
              {t('settings.themeLight')}
            </DropdownMenu.RadioItem>
          </DropdownMenu.RadioGroup>
          <DropdownMenu.Label className="px-3 pt-2 text-meta text-ink-muted">
            {t('nav.language')}
          </DropdownMenu.Label>
          <DropdownMenu.RadioGroup value={language} onValueChange={(v) => setLanguage(v as Language)}>
            <DropdownMenu.RadioItem value="ar" lang="ar" className={item}>
              <span className="flex size-4 items-center justify-center" aria-hidden>
                <DropdownMenu.ItemIndicator className="size-2 rounded-full bg-accent" />
              </span>
              العربية
            </DropdownMenu.RadioItem>
            <DropdownMenu.RadioItem value="en" lang="en" className={item}>
              <span className="flex size-4 items-center justify-center" aria-hidden>
                <DropdownMenu.ItemIndicator className="size-2 rounded-full bg-accent" />
              </span>
              English
            </DropdownMenu.RadioItem>
          </DropdownMenu.RadioGroup>
          <DropdownMenu.Separator className="my-1 h-px bg-glass-border" />
          <DropdownMenu.Item
            className={item}
            onSelect={() =>
              logout.mutate(undefined, {
                onSettled: () => {
                  toast(t('auth.signedOut'));
                  navigate('/login', { replace: true });
                },
              })
            }
          >
            <LogOut className="size-4 text-ink-muted rtl:-scale-x-100" aria-hidden />
            {t('nav.logout')}
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
