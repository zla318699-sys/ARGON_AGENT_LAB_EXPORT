import { Building2, ChevronLeft } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Navigate, useNavigate } from 'react-router';

import { useSelectTenant, useSession } from '@/api/queries';
import { useErrorMessage } from '@/app/error-message';
import { Loading, SignedOutRedirect } from '@/app/gates';
import { Banner, cx, Spinner, Surface } from '@/ds';

import { AuthFrame } from './AuthFrame';

export function TenantChooserPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const session = useSession();
  const select = useSelectTenant();
  const describe = useErrorMessage();

  if (session.isPending) return <Loading />;
  if (!session.data) return <SignedOutRedirect />;
  if (session.data.password_change_required) return <Navigate to="/change-password" replace />;
  const { memberships, tenant } = session.data;
  if (memberships.length < 2 && tenant) return <Navigate to="/" replace />;

  return (
    <AuthFrame>
      <Surface aria-labelledby="tenant-title" className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <h1 id="tenant-title" className="text-headline">
            {t('auth.chooseTenantTitle')}
          </h1>
          <p className="text-ink-muted">{t('auth.chooseTenantLead')}</p>
        </div>
        {select.error ? (
          <Banner tone="danger" live="assertive">
            {describe(select.error)}
          </Banner>
        ) : null}
        <ul className="flex flex-col gap-3">
          {memberships.map((membership) => {
            const pending = select.isPending && select.variables === membership.tenant_id;
            const current = tenant?.id === membership.tenant_id;
            return (
              <li key={membership.tenant_id}>
                <button
                  type="button"
                  disabled={select.isPending}
                  aria-label={t('auth.enterTenant', { tenant: membership.tenant_name })}
                  aria-current={current || undefined}
                  onClick={() =>
                    select.mutate(membership.tenant_id, { onSuccess: () => navigate('/', { replace: true }) })
                  }
                  className={cx(
                    'flex w-full min-h-16 items-center gap-4 rounded-control border bg-glass px-4 py-3 text-start transition-micro',
                    'hover:border-accent hover:bg-glass-strong disabled:opacity-60',
                    current ? 'border-accent' : 'border-control-border',
                  )}
                >
                  <Building2 className="size-6 shrink-0 text-secondary" aria-hidden />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate font-medium text-ink">
                      <bdi>{membership.tenant_name}</bdi>
                    </span>
                    <span className="text-meta text-ink-muted">{t(`roles.${membership.role}`)}</span>
                  </span>
                  {pending ? (
                    <Spinner className="text-accent" />
                  ) : (
                    <ChevronLeft className="size-5 text-ink-muted ltr:-scale-x-100" aria-hidden />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </Surface>
    </AuthFrame>
  );
}

export { TenantChooserPage as Component };
