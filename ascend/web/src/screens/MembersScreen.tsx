import { api } from '../api/client';
import { Badge, Button, GlassCard, Notice, Skeleton } from '../ds';
import { useResource } from '../hooks/useResource';
import { useI18n } from '../i18n/I18nProvider';

export function MembersScreen() {
  const { t } = useI18n();
  const [load, fetchMembers] = useResource(api.members);

  return (
    <GlassCard aria-labelledby="members-title" className="screen-enter">
      <h1 id="members-title" className="mb-4 text-2xl font-bold">
        {t('members.title')}
      </h1>
      {load.status === 'loading' && (
        <div aria-busy="true" aria-label={t('loading')} className="flex flex-col gap-2">
          <Skeleton className="h-14" />
          <Skeleton className="h-14" />
        </div>
      )}
      {load.status === 'error' && (
        <div className="flex flex-col gap-3">
          <Notice tone="danger">{t('error.generic')}</Notice>
          <Button variant="quiet" onClick={fetchMembers} className="self-start">
            {t('action.retry')}
          </Button>
        </div>
      )}
      {load.status === 'ready' &&
        (load.data.length <= 1 ? (
          <p className="text-ink-muted">{t('members.empty')}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {load.data.map((m) => (
              <li
                key={m.id}
                className="flex items-center justify-between gap-3 rounded-[var(--radius-control)] border border-glass-border bg-glass px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="font-medium">
                    <bdi>{m.displayName}</bdi>
                  </p>
                  <p className="truncate text-sm text-ink-muted" dir="ltr">
                    {m.email}
                  </p>
                </div>
                <Badge tone={m.role === 'owner' ? 'accent' : 'secondary'}>{t(`role.${m.role}`)}</Badge>
              </li>
            ))}
          </ul>
        ))}
    </GlassCard>
  );
}
